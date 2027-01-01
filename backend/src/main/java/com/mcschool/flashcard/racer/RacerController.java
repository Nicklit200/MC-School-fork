package com.mcschool.flashcard.racer;

import com.mcschool.flashcard.common.FullVersionTeachers;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/v1/racer")
public class RacerController {
    private final JdbcTemplate db;
    private final ObjectMapper json;

    public RacerController(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    public static class Progress {
        public int xp, mechanic, used, streak;
        public int coins = 2500;
        public String day = "", bonusDay = "", race = "", mode = "";
        public long started, now;
        public Set<Integer> cars = new HashSet<>(Set.of(0));
        public Map<String,Long> parts = new HashMap<>();
        public int[] paint = {0,1,2};
        public int[] decals = {0,0,0};
        public int level() {
            return xp >= 3000 ? 6 : xp >= 1800 ? 5 : xp >= 1000 ? 4 : xp >= 500 ? 3 : xp >= 200 ? 2 : 1;
        }
    }

    public record Action(String action, int car, int item, String mode, String race,
                         int meters, int near, int speed, boolean won) {}

    public static void authorize(AuthenticatedUser user) {
        if (user == null || !FullVersionTeachers.OWNER.equals(user.id()) || user.role() != Role.TEACHER)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    @PostMapping
    @Transactional
    public Progress play(@AuthenticationPrincipal AuthenticatedUser user, @RequestBody Action a) {
        authorize(user);
        db.update("INSERT INTO private_racer VALUES (?, ?) ON CONFLICT DO NOTHING", user.id(), json.writeValueAsString(new Progress()));
        Progress p = json.readValue(db.queryForObject("SELECT progress FROM private_racer WHERE owner_id=? FOR UPDATE", String.class, user.id()), Progress.class);
        p.now = System.currentTimeMillis();
        String today = LocalDate.now(ZoneId.of("Europe/Berlin")).toString();
        if (!today.equals(p.day)) {
            p.used = 0;
            p.day = today;
        }
        apply(p, a);
        db.update("UPDATE private_racer SET progress=? WHERE owner_id=?", json.writeValueAsString(p), user.id());
        return p;
    }

    private static void require(boolean valid) {
        if (!valid) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }

    static void apply(Progress p, Action a) {
        int c = a.car(), i = a.item();
        require(a.action() != null && p.cars.contains(c));
        switch (a.action()) {
            case "load" -> {}
            // Teacher-only simulation. No queries or writes to pupil homework.
            case "practiceBonus" -> {
                require(!p.day.equals(p.bonusDay));
                p.streak = p.bonusDay.equals(LocalDate.parse(p.day).minusDays(1).toString()) ? p.streak + 1 : 1;
                p.bonusDay = p.day;
                p.coins += 150 + switch (p.streak) {
                    case 3 -> 50; case 7 -> 150; case 14 -> 300; case 30 -> 1000; default -> 0;
                };
            }
            case "start" -> {
                require(p.used < (p.bonusDay.equals(p.day) ? 6 : 3));
                require(a.mode() != null && (Set.of("race", "solo").contains(a.mode())
                    || ("boss1".equals(a.mode()) && p.level() >= 2 && !p.cars.contains(1))
                    || ("boss2".equals(a.mode()) && p.level() >= 4 && !p.cars.contains(2))));
                p.mode = a.mode();
                p.race = UUID.randomUUID().toString();
                p.started = p.now;
                p.used++;
            }
            case "finish" -> {
                require(!p.race.isEmpty() && p.race.equals(a.race()));
                require(p.now - p.started >= 35000 && a.meters() >= 0 && a.meters() <= 3000
                    && a.speed() >= 0 && a.speed() <= 300 && a.near() >= 0 && a.near() <= 100);
                require(!a.won() || a.meters() == 3000);
                boolean solo = p.mode.equals("solo"), boss = p.mode.startsWith("boss");
                require(!solo || a.meters() == 3000);
                int goals = (a.meters() == 3000 ? 1 : 0) + (a.speed() >= 180 ? 1 : 0) + (a.near() >= 10 ? 1 : 0);
                int base = a.won() ? (boss ? 200 : 100) : 30;
                p.xp += solo ? 10 + a.near() + goals * 5 : base + a.near() * 2 + goals * 20;
                if (boss && a.won()) p.cars.add(p.mode.equals("boss1") ? 1 : 2);
                p.race = "";
            }
            case "buy" -> {
                int[] price = {200,300,600,1000,800,2000,300,700,1500,100,50};
                int[] level = {2,2,3,4,5,6,2,3,5,1,1};
                require(i >= 0 && i < price.length && p.level() >= level[i] && p.coins >= price[i]);
                if (i < 6) {
                    String key = c + "-" + i;
                    require(!p.parts.containsKey(key));
                    if (i == 5) require(p.parts.getOrDefault(c+"-3",Long.MAX_VALUE) <= p.now);
                    int[] minutes = {10,15,30,120,30,240};
                    p.parts.put(key, p.now + minutes[i] * 600L * (100 - p.mechanic * 15));
                } else if (i < 9) {
                    require(p.mechanic == i - 6);
                    p.mechanic++;
                } else if (i == 9) p.paint[c] = (p.paint[c]+1)%6;
                else p.decals[c] = 1 - p.decals[c];
                p.coins -= price[i];
            }
            default -> require(false);
        }
    }
}
