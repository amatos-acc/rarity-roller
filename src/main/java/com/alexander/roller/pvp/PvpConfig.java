package com.alexander.roller.pvp;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

/**
 * Turns on WebSockets and connects the PvP handler to the address /pvp. Only pages from
 * this same site may connect (Spring's default), so another website can't join rooms
 * from a visitor's browser.
 */
@Configuration
@EnableWebSocket
public class PvpConfig implements WebSocketConfigurer {

    private final PvpSocketHandler handler;

    public PvpConfig(PvpSocketHandler handler) {
        this.handler = handler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/pvp");
    }
}
