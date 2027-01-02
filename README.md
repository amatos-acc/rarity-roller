# Rarity Roller

A number-rolling game. Every roll is a random number from **-2,000,000.00 to 2,000,000.00**
(400,000,001 possibilities), and the game tells you how rare it is: which of **958 categories**
it matches, how many points that's worth, and which of **50 tiers** it lands in. Rare rolls (and
the really bad ones) get a storybook-style animated scene with sound, from a few seconds up to a
97-second finale.

Inspired by the roll-and-rarity idea of RNGdle; the categories, tiers, art and code are all
original.

![A Legendary roll's effect](docs/effect.jpg)

## Features

- **958 categories in 14 themes:** digit patterns, decimals, divisibility, round numbers, math,
  famous numbers, games, science, computers, shapes, clock and calendar, music and more. Each one
  has exact odds (counted over all 400,000,001 rolls) and a "Why?" button that explains, step by step, why a number matches.
- **Points and tiers:** a roll's rarest category counts in full, the next rarest half, the next a
  quarter, and so on. The total decides its tier, from Oblivion (the 18 worst rolls possible) up to
  Zenith (the top 2).
- **Effects:** every tier from Noted up, and every bad tier from Bland down, has its own animated
  storybook scene and sound. The rarest tiers mix detailed painted figures (a phoenix, hippocamps,
  a whale of starlight) with real physics: sand, fire, sparks, smoke, lightning and rains of gold.
  Open the site with `?effects` on the end of the address for a button per tier, a speed setting
  (normal, 2× or 4×) and a Play all button that plays every effect in turn.
- **Collection, history and Hall of Fame:** see which categories you've found, your last 100 rolls,
  your best and worst, and a Hall of Fame of your top 50 Epic-or-better rolls.
- **Easiest to find next:** the Collection hints at the five commonest categories you haven't
  found, by theme and odds only, so the names stay a surprise.
- **Save image:** download any roll, from the result card or your history, as a 1200×630 picture.
- **Check any number:** type a number to see everything it matches, without it counting as a roll.
- **PvP:** make a room, send the invite link, and roll against a friend.
- **Accounts:** progress is saved on the server in PostgreSQL. Passwords are hashed with BCrypt,
  wrong passwords slow a name down, and browsers you've used before are trusted.

![The Details tab](docs/details.jpg)
![The Collection tab](docs/collection.jpg)

## Running it

You need:
- **Java 25** or newer (for example [Eclipse Temurin](https://adoptium.net))
- **PostgreSQL** (developed on 17)
- About 1.5 GB of free memory: the game keeps its number tables in memory.

Make a database. On a Mac with Homebrew:

```
brew install postgresql@17
brew services start postgresql@17
createdb rarity_roller
```

Then start the game from the project folder:

```
./mvnw spring-boot:run
```

and open <http://localhost:8080>. Make an account and start rolling. The tables are created the
first time it starts (Flyway migrations in `src/main/resources/db/migration`).

By default it connects to `jdbc:postgresql://localhost:5432/rarity_roller` as your own user with no
password, which is how Homebrew's PostgreSQL works. To use another database, set the environment
variables `DB_URL`, `DB_USER` and `DB_PASSWORD`.

## Tests

```
./mvnw test
```

The tests use an in-memory H2 database, so they don't need PostgreSQL.

## Changing categories

The odds of every category and the points of every possible roll are counted ahead of time over
all 400,000,001 rolls and saved in `src/main/resources/odds.csv` and `leaderboard.csv.gz`. After
adding or changing a category, count them again (each takes about 3 to 6 minutes and needs about
8 GB of memory):

```
./mvnw -q compile dependency:build-classpath -Dmdep.outputFile=cp.txt
java -Xmx8g -cp target/classes:$(cat cp.txt) com.alexander.roller.rarity.OddsCalculator
./mvnw -q process-resources
java -Xmx8g -cp target/classes:$(cat cp.txt) com.alexander.roller.rarity.LeaderboardCalculator
```

The app refuses to start if the leaderboard file doesn't match the categories, and saved rolls are
scored again by themselves the next time it starts.

## How it's built

- **Spring Boot 4** (Java 25) with Spring Security, Spring Data JPA, Flyway and Thymeleaf
- **PostgreSQL** for accounts, saved rolls and collections
- **Plain HTML, CSS and JavaScript** for the game page (no build step), with WebSockets for PvP

| Folder | What's in it |
|---|---|
| `src/main/java/.../rarity` | The categories, odds, points, tiers and "Why?" explanations |
| `src/main/java/.../account` | Accounts, login limits, saved progress |
| `src/main/java/.../api` | The JSON API the page uses |
| `src/main/java/.../pvp` | PvP rooms over WebSockets |
| `src/main/resources/static` | The game page, effects, art and sounds |

## License

[MIT](LICENSE)
