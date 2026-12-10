// Idempotent seed: 18 service categories, their problem types, and an optional dev admin.
// Run: npm run db:seed
import "../src/config/env.js";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  { slug: "motorcycle", name: "Motorcycle", description: "Repair & maintenance", icon: "bike" },
  { slug: "car-services", name: "Car Services", description: "Care for your car", icon: "car" },
  { slug: "plumbing", name: "Plumbing", description: "Leaks, pipes & more", icon: "wrench" },
  { slug: "electrical", name: "Electrical", description: "Safe electrical fixes", icon: "zap" },
  { slug: "ac-fridge", name: "AC & Fridge", description: "Stay cool, stay fresh", icon: "air-vent" },
  { slug: "home-appliances", name: "Home Appliances", description: "Everyday essentials", icon: "washing-machine" },
  { slug: "mobile-laptop", name: "Mobile & Laptop", description: "Get back online", icon: "smartphone" },
  { slug: "cleaning", name: "Cleaning", description: "A fresh start", icon: "sparkles" },
  { slug: "generator", name: "Generator", description: "Reliable backup power", icon: "plug" },
  { slug: "solar-inverter", name: "Solar & Inverter", description: "Power your everyday", icon: "sun" },
  { slug: "water-purifier", name: "Water Purifier", description: "Clean water solutions", icon: "droplets" },
  { slug: "handyman", name: "Handyman", description: "Home repairs & more", icon: "hammer" },
  { slug: "bicycle", name: "Bicycle", description: "Keep moving", icon: "bike" },
  { slug: "sewing-machine", name: "Sewing Machine", description: "Repairs & servicing", icon: "scissors" },
  { slug: "agricultural-equipment", name: "Agricultural Equipment", description: "Farm equipment care", icon: "tractor" },
  { slug: "electronics", name: "Electronics", description: "Specialist repairs", icon: "monitor" },
  { slug: "mechanical-equipment", name: "Mechanical Equipment", description: "Expert maintenance", icon: "cog" },
  { slug: "security-systems", name: "Security Systems", description: "Protect your space", icon: "shield" },
];

// Problem types from the customer prototype (only 5 categories defined there so far).
const problemTypes = {
  motorcycle: ["Bike not starting", "Engine stopping", "Battery problem", "Brake problem", "Tyre puncture", "Unusual engine noise", "Electrical issue"],
  "ac-fridge": ["AC not cooling", "Fridge not cooling", "Water leakage", "Unusual noise"],
  plumbing: ["Leaking pipe", "Blocked drain", "Tap repair", "Low water pressure"],
  electrical: ["Power keeps going off", "Outlet not working", "Wiring issue"],
  "mobile-laptop": ["Overheating", "Screen repair", "Battery problem", "Device not starting"],
};

async function seedCategories() {
  for (const [index, c] of categories.entries()) {
    const category = await prisma.serviceCategory.upsert({
      where: { slug: c.slug },
      update: { name: c.name, description: c.description, icon: c.icon, sortOrder: index },
      create: { ...c, sortOrder: index },
    });
    for (const [i, name] of (problemTypes[c.slug] ?? []).entries()) {
      await prisma.service.upsert({
        where: { categoryId_name: { categoryId: category.id, name } },
        update: { sortOrder: i },
        create: { categoryId: category.id, name, sortOrder: i },
      });
    }
  }
  console.log(`Categories: ${categories.length}`);
}

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("Admin: skipped (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set)");
    return;
  }
  if (password.length < 8) throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // Never silently overwrite an existing account's role or password.
    console.log(`Admin: already exists (role ${existing.role}), left unchanged`);
    return;
  }
  await prisma.user.create({
    data: { role: "ADMIN", fullName: "ProntoGo Admin", email, passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log("Admin: created");
}

try {
  await seedCategories();
  await seedAdmin();
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
