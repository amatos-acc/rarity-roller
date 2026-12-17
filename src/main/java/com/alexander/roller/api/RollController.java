package com.alexander.roller.api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alexander.roller.roll.Roll;
import com.alexander.roller.roll.RollService;

/**
 * The web API. {@code @RestController} means each method's return value is sent
 * back to the browser as JSON.
 */
@RestController
@RequestMapping("/api")
public class RollController {

    /** What the browser receives for one roll. */
    public record RollResponse(long hundredths, String display) {
        static RollResponse of(Roll roll) {
            return new RollResponse(roll.hundredths(), roll.display());
        }
    }

    private final RollService rollService;

    // Spring sees this constructor and passes in its shared RollService.
    public RollController(RollService rollService) {
        this.rollService = rollService;
    }

    /** GET /api/roll → {"hundredths": -123456, "display": "-1,234.56"} */
    @GetMapping("/roll")
    public RollResponse roll() {
        return RollResponse.of(rollService.roll());
    }
}
