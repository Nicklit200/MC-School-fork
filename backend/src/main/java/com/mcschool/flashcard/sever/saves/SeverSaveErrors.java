package com.mcschool.flashcard.sever.saves;

import com.mcschool.flashcard.common.ApiErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import java.sql.SQLException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** A message of the database can quote a whole row, the game with it. So only the kind of the trouble gets into the log. */
@RestControllerAdvice(assignableTypes = {SeverSaveController.class, SeverSaveOwnerController.class})
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SeverSaveErrors {

    private static final Logger log = LoggerFactory.getLogger(SeverSaveErrors.class);

    @ExceptionHandler({DataAccessException.class, TransactionException.class})
    public ResponseEntity<ApiErrorResponse> handleDatabase(Exception ex, HttpServletRequest request) {
        String state = null;
        for (Throwable cause = ex; cause != null && state == null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql) state = sql.getSQLState();
        }
        log.error("Saved games: {} {} failed with {}, SQL state {}", request.getMethod(), request.getRequestURI(),
                ex.getClass().getSimpleName(), state);
        return ResponseEntity.internalServerError()
                .body(ApiErrorResponse.of(500, "INTERNAL_ERROR", "An unexpected error occurred", request.getRequestURI()));
    }
}
