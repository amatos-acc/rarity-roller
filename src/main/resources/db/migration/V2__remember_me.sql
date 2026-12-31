-- Stage 2 of accounts: "Remember me" logins. Spring Security's JdbcTokenRepositoryImpl expects
-- exactly this table. Each remembered browser gets a row: series names the browser, token
-- changes every time the cookie is used, so a stolen, already-used cookie stops working.
create table persistent_logins (
    username  varchar(64) not null,
    series    varchar(64) primary key,
    token     varchar(64) not null,
    last_used timestamp   not null
);
