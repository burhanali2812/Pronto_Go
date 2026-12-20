package com.prontogo.e2e;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Draws the photos used in the tests (problem photo, CNIC, utility bill). No real document is used. */
final class TestImages {
    private static final Path DIR = Path.of("target", "test-images");

    private TestImages() {}

    static Path problemPhoto() {
        BufferedImage img = canvas(900, 600, new Color(214, 226, 235));
        Graphics2D g = graphics(img);
        g.setColor(new Color(120, 130, 140));
        g.fillRoundRect(120, 230, 660, 70, 30, 30);
        g.fillRoundRect(420, 230, 70, 260, 30, 30);
        g.setColor(new Color(40, 120, 220));
        for (int i = 0; i < 5; i++) g.fillOval(500 + i * 18, 320 + i * 42, 22, 32);
        g.dispose();
        return save(img, "problem.jpg");
    }

    static Path cnic(String fileName, String name, String number) {
        return page(fileName, new String[] {"PAKISTAN National Identity Card", "Name", name, "Father Name", "Abdul Rehman", "Identity Number", number});
    }

    static Path bill(String fileName, String... addressLines) {
        String[] lines = new String[addressLines.length + 3];
        lines[0] = "ELECTRICITY BILL";
        lines[1] = "Name and Address";
        lines[2] = "MUHAMMAD ALI KHAN";
        System.arraycopy(addressLines, 0, lines, 3, addressLines.length);
        return page(fileName, lines);
    }

    /** The same picture made unreadable: shrunk to a few pixels and enlarged again. */
    static Path blurred(Path source, String fileName) {
        try {
            BufferedImage in = ImageIO.read(source.toFile());
            BufferedImage small = new BufferedImage(36, 24, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = graphics(small);
            g.drawImage(in, 0, 0, 36, 24, null);
            g.dispose();
            BufferedImage out = new BufferedImage(in.getWidth(), in.getHeight(), BufferedImage.TYPE_INT_RGB);
            g = graphics(out);
            g.drawImage(small, 0, 0, in.getWidth(), in.getHeight(), null);
            g.dispose();
            return save(out, fileName);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** A text file with an image extension or type. */
    static Path notAnImage(String fileName) {
        try {
            Files.createDirectories(DIR);
            return Files.writeString(DIR.resolve(fileName), "This is a text file, not a photo.").toAbsolutePath();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static Path page(String fileName, String[] lines) {
        BufferedImage img = canvas(1200, 160 + lines.length * 90, Color.WHITE);
        Graphics2D g = graphics(img);
        g.setColor(Color.BLACK);
        g.setFont(new Font("Arial", Font.PLAIN, 48));
        for (int i = 0; i < lines.length; i++) g.drawString(lines[i], 80, 130 + i * 90);
        g.dispose();
        return save(img, fileName);
    }

    private static BufferedImage canvas(int w, int h, Color background) {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(background);
        g.fillRect(0, 0, w, h);
        g.dispose();
        return img;
    }

    private static Graphics2D graphics(BufferedImage img) {
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        return g;
    }

    private static Path save(BufferedImage img, String fileName) {
        try {
            Files.createDirectories(DIR);
            Path file = DIR.resolve(fileName);
            ImageIO.write(img, "jpg", file.toFile());
            return file.toAbsolutePath();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
