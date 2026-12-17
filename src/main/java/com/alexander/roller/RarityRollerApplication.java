package com.alexander.roller;

import java.time.Clock;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class RarityRollerApplication {

	public static void main(String[] args) {
		SpringApplication.run(RarityRollerApplication.class, args);
	}

	/** The clock live categories use. Tests can swap in a fixed clock. */
	@Bean
	Clock clock() {
		return Clock.systemDefaultZone();
	}

}
