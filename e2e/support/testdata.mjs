// Test data for the Selenium suite. Uses the backend's own Prisma client and helpers.
//   node support/testdata.mjs seed     -> creates test accounts, prints one line "E2E_JSON:{...}"
//   node support/testdata.mjs cleanup  -> deletes every test account, its files and its alerts
// All accounts use the reserved test domain / 0399 phone range, so cleanup never touches real users.
import { prisma } from "../../backend/src/config/prisma.js";
import { hashPassword } from "../../backend/src/utils/password.js";
import { deleteStoredImage } from "../../backend/src/services/storage/storage.service.js";
import { TEST_EMAIL_DOMAIN, cleanupTestUsers, uniqueEmail, uniquePhone } from "../../backend/tests/helpers.js";

const PASSWORD = "Secret#1234";
// A remote test area so no real provider is in range.
const BASE = { latitude: 25.9, longitude: 64.6 };
const KM = 1 / 111.32; // degrees of latitude per km
const north = (km) => ({ latitude: BASE.latitude + km * KM, longitude: BASE.longitude });
const east = (km) => ({ latitude: BASE.latitude, longitude: BASE.longitude + (km * KM) / Math.cos((BASE.latitude * Math.PI) / 180) });
const toE164 = (local) => `+92${local.slice(1)}`;

async function seed() {
  const passwordHash = await hashPassword(PASSWORD);
  const bySlug = Object.fromEntries((await prisma.serviceCategory.findMany({ where: { slug: { in: ["plumbing", "electrical"] } }, include: { services: { orderBy: { sortOrder: "asc" } } } })).map((c) => [c.slug, c]));
  const { plumbing, electrical } = bySlug;

  async function user(role, key, fullName, extra = {}) {
    const phone = uniquePhone();
    const u = await prisma.user.create({ data: { role, fullName, email: uniqueEmail(`e2e-${key}`), phone: toE164(phone), passwordHash, ...extra } });
    return { id: u.id, email: u.email, phone, name: fullName };
  }
  const address = (line) => ({ addresses: { create: { label: "Home", addressLine: line, city: "Test Town", ...BASE, isDefault: true } } });

  // An approved provider that is online, with workers: [name, status].
  async function provider(key, owner, businessName, place, { workers = [], category = plumbing, ...profile } = {}) {
    const u = await user("PROVIDER", key, owner, {
      providerProfile: {
        create: {
          businessName, addressLine: "Shop 3, Main Bazaar", city: "Test Town", ...place, coverageRadiusKm: 10,
          verificationStatus: "APPROVED", submittedAt: new Date(), verifiedAt: new Date(), isOnline: true,
          categories: { create: [{ categoryId: category.id }] },
          ...profile,
        },
      },
    });
    const p = await prisma.providerProfile.findUniqueOrThrow({ where: { userId: u.id } });
    const team = [];
    for (const [name, status] of workers) {
      const phone = uniquePhone();
      const w = await prisma.user.create({
        data: { role: "WORKER", fullName: name, phone: toE164(phone), passwordHash, worker: { create: { providerId: p.id, status, experienceYears: 5, skills: { create: [{ categoryId: category.id }] } } } },
        include: { worker: true },
      });
      team.push({ id: w.worker.id, phone, name });
    }
    return { ...u, profileId: p.id, businessName, workers: team };
  }
  const setup = { verificationStatus: "NOT_SUBMITTED", submittedAt: null, verifiedAt: null, isOnline: false, addressLine: "Shop No 12, Street 5, G-10 Markaz", city: "Islamabad" };

  const [admin, customer, customer2, customer3, suspended, provider1, provider2] = await Promise.all([
    user("ADMIN", "admin", "Test Admin"),
    user("CUSTOMER", "customer", "Sara Khan", address("House 12, Street 4, Test Town")),
    user("CUSTOMER", "customer2", "Ayesha Noor", address("House 7, Street 9, Test Town")),
    user("CUSTOMER", "customer3", "Omar Farooq", address("House 30, Street 1, Test Town")),
    user("CUSTOMER", "suspended", "Blocked User", { status: "SUSPENDED" }),
    provider("provider", "Bilal Ahmed", "Bilal Plumbing Works", north(2), { workers: [["Imran Ali", "AVAILABLE"], ["Kashif Mehmood", "AVAILABLE"], ["Nadeem Akhtar", "OFFLINE"]] }),
    provider("provider2", "Usman Ghani", "Usman Pipe Masters", east(3), { workers: [["Adnan Shah", "AVAILABLE"]] }),
  ]);
  // Providers that must NOT get a plumbing request sent from BASE with a 5 km search area, one reason each.
  const [offline, otherService, noWorker, tooFar, smallArea, notVerified] = await Promise.all([
    provider("offline", "Offline Owner", "Offline Plumbers", north(1.5), { isOnline: false, workers: [["Worker One", "AVAILABLE"]] }),
    provider("electric", "Electric Owner", "Bright Electric", north(1), { category: electrical, workers: [["Worker Two", "AVAILABLE"]] }),
    provider("noworker", "Busy Owner", "Busy Plumbers", east(1), { workers: [["Worker Three", "OFFLINE"]] }),
    provider("far", "Far Owner", "Far Pipe Works", north(8), { coverageRadiusKm: 15, workers: [["Worker Four", "AVAILABLE"]] }),
    provider("small", "Small Owner", "Small Area Plumbers", north(4), { coverageRadiusKm: 3, workers: [["Worker Five", "AVAILABLE"]] }),
    provider("pending", "Hamza Tariq", "Hamza Pipe Point", east(2), { verificationStatus: "PENDING", verifiedAt: null, cnicName: "Hamza Tariq", cnicNumber: `9${String(Math.floor(Math.random() * 1e12)).padStart(12, "0")}`, workers: [["Worker Six", "AVAILABLE"]] }),
  ]);
  // Business details filled in, documents not sent yet (for the CNIC / utility bill tests).
  const newProviders = await Promise.all(
    ["Ali Electric Works", "Karim Repairs", "Noor Services"].map((name, i) => provider(`new${i + 1}`, "Muhammad Ali Khan", name, north(0.5), { ...setup, category: electrical })),
  );

  return {
    password: PASSWORD, base: BASE, admin, customer, customer2, customer3, suspended, provider: provider1, provider2,
    ineligible: { offline, otherService, noWorker, tooFar, smallArea, notVerified }, newProviders,
    plumbing: { id: plumbing.id, services: plumbing.services.map((s) => ({ id: s.id, name: s.name })) },
  };
}

// Uploaded test files (Cloudinary) and the alerts test accounts caused for real admins go first.
async function cleanup() {
  const where = { OR: [{ email: { endsWith: `@${TEST_EMAIL_DOMAIN}` } }, { phone: { startsWith: "+92399" } }] };
  const [requestImages, jobPhotos, documents, profiles, reports] = await Promise.all([
    prisma.requestImage.findMany({ where: { uploadedBy: where } }),
    prisma.jobPhoto.findMany({ where: { job: { customer: where } } }),
    prisma.verificationDocument.findMany({ where: { provider: { user: where } } }),
    prisma.providerProfile.findMany({ where: { user: where }, select: { id: true } }),
    prisma.jobReport.findMany({ where: { customer: where }, select: { id: true } }),
  ]);
  const files = [...requestImages, ...jobPhotos, ...documents];
  await Promise.all(files.map((f) => deleteStoredImage(f)));
  await prisma.notification.deleteMany({ where: { entityId: { in: [...profiles, ...reports].map((x) => x.id) } } });
  await cleanupTestUsers();
  return { cleaned: true, files: files.length, usersLeft: await prisma.user.count({ where }) };
}

const command = process.argv[2];
try {
  if (command !== "seed" && command !== "cleanup") throw new Error("Usage: node support/testdata.mjs seed|cleanup");
  console.log(`E2E_JSON:${JSON.stringify(command === "seed" ? await seed() : await cleanup())}`);
} finally {
  await prisma.$disconnect();
}
