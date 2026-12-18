package com.mcschool.flashcard.product;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Tells the web app which product it is running in, so it shows only that product's screens. */
@RestController
@RequestMapping("/api/v1/public/product")
public class ProductController {

    private final ProductProperties product;

    public ProductController(ProductProperties product) {
        this.product = product;
    }

    @GetMapping
    public Map<String, String> product() {
        return Map.of("mode", product.mode().name());
    }
}
