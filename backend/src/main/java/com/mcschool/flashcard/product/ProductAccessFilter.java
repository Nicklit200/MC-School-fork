package com.mcschool.flashcard.product;

import tools.jackson.databind.ObjectMapper;
import com.mcschool.flashcard.common.ApiErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** In Stundo mode, answers 404 for every API outside {@link StundoApiPolicy}. No effect on the school. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 5)
public class ProductAccessFilter extends OncePerRequestFilter {

    private final ProductProperties product;
    private final ObjectMapper objectMapper;

    public ProductAccessFilter(ProductProperties product, ObjectMapper objectMapper) {
        this.product = product;
        this.objectMapper = objectMapper;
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
            // Written here on purpose: sendError would re-dispatch to /error, which the security
            // chain answers with 401, and a signed-in teacher would look signed out.
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(response.getWriter(), ApiErrorResponse.of(
                    HttpServletResponse.SC_NOT_FOUND, "NOT_FOUND", "Not found", path));
            return;
        }
        chain.doFilter(request, response);
    }
}
