package com.mcschool.flashcard.racer;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.StructuredMessageCreateParams;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

/** The companion's understanding of speech in Sever. The game itself walks and fights;
 * the model only chooses the words and one action from a fixed list. */
@Service
public class SeverBuddyService {
    static final String MODEL = "claude-haiku-5-5";

    public record Line(String who, String text) {}
    public record Ask(String text, String name, String kind, int brave, int chatty, String facts, List<Line> log) {}
    public record Answer(String say, String action, String what, boolean refuse) {}

    private final AnthropicClient client;
    private final String rules;

    public SeverBuddyService(@Value("${app.sever.anthropic-api-key:}") String key) {
        client = key.isBlank() ? null : AnthropicOkHttpClient.builder().apiKey(key.strip())
                .timeout(Duration.ofSeconds(12)).maxRetries(1).build();
        try {
            rules = new ClassPathResource("sever/buddy.md").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public boolean ready() { return client != null; }

    /** Empty when the model declined or ran out of room: the game then uses its simple orders. */
    public Optional<Answer> think(Ask ask) {
        StructuredMessageCreateParams<Answer> params = MessageCreateParams.builder()
                .model(MODEL).maxTokens(1500L).system(rules)
                .outputConfig(Answer.class)
                .addUserMessage(prompt(ask)).build();
        var reply = client.messages().create(params);
        if (!reply.stopReason().filter(StopReason.END_TURN::equals).isPresent()) return Optional.empty();
        return reply.content().stream().flatMap(c -> c.text().stream())
                .reduce((a, b) -> b).map(t -> t.text());
    }

    static String prompt(Ask a) {
        var out = new StringBuilder("Тебя зовут ").append(a.name()).append(". Характер: ").append(a.kind())
                .append(". Смелость ").append(a.brave()).append(" из 10, болтливость ").append(a.chatty())
                .append(" из 10.\n\nОбстановка:\n").append(a.facts()).append("\n\nПоследние реплики:\n");
        for (Line l : a.log() == null ? List.<Line>of() : a.log())
            out.append("me".equals(l.who()) ? "Игрок: " : "Ты: ").append(l.text()).append('\n');
        return out.append("\nИгрок говорит сейчас: ").append(a.text()).toString();
    }
}
