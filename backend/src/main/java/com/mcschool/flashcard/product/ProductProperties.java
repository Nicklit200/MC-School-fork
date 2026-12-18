package com.mcschool.flashcard.product;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code app.product.mode}: SCHOOL (default, the Mindcrafti school site) or STUNDO
 * (the paid service for independent teachers, its own deployment and database).
 */
@ConfigurationProperties(prefix = "app.product")
public record ProductProperties(ProductMode mode) {
    public ProductProperties {
        if (mode == null) mode = ProductMode.SCHOOL;
    }

    public boolean stundo() {
        return mode == ProductMode.STUNDO;
    }
}
