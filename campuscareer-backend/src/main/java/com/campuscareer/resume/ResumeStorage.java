package com.campuscareer.resume;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

/**
 * Saves resume files on the local disk. On Google Cloud this class would be swapped for one that
 * writes to Cloud Storage; nothing else in the app would change.
 */
@Component
public class ResumeStorage {

    private final Path root;

    public ResumeStorage(@Value("${campuscareer.storage.resume-dir:./data/resumes}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot create resume folder " + root, e);
        }
    }

    /** Stores the bytes under a new random name and returns that name (the storage key). */
    public String save(byte[] bytes, String extension) {
        String key = UUID.randomUUID() + extension;
        try {
            Files.write(resolve(key), bytes);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store resume", e);
        }
        return key;
    }

    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException("Could not delete resume", e);
        }
    }

    /** Makes sure a key can never point outside the resume folder. */
    private Path resolve(String key) {
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Invalid storage key");
        }
        return path;
    }
}
