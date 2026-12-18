package com.mcschool.flashcard.product;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** In Stundo mode, answers 404 for every API outside {@link StundoApiPolicy}. No effect on the school. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 5)
public class ProductAccessFilter extends OncePerRequestFilter {

    private final ProductProperties product;

    public ProductAccessFilter(ProductProperties product) {
        this.product = product;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !product.stundo();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (!StundoApiPolicy.allows(path)) {
            response.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        chain.doFilter(request, response);
    }
}
