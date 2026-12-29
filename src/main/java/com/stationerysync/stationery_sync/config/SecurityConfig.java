package com.stationerysync.stationery_sync.config;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public UserDetailsService users(
            PasswordEncoder encoder,
            @Value("${app.operator.username:operator}") String operatorUser,
            @Value("${app.operator.password:op123}") String operatorPass,
            @Value("${app.admin.username:admin}") String adminUser,
            @Value("${app.admin.password:admin123}") String adminPass) {
        UserDetails operator = User.withUsername(operatorUser)
                .password(encoder.encode(operatorPass))
                .roles("OPERATOR")
                .build();
        UserDetails admin = User.withUsername(adminUser)
                .password(encoder.encode(adminPass))
                .roles("ADMIN")
                .build();
        return new InMemoryUserDetailsManager(operator, admin);
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .authorizeHttpRequests(auth -> auth
                        // Static frontend assets and health check are public
                        .requestMatchers("/", "/index.html", "/css/**", "/js/**", "/assets/**", "/favicon.ico", "/api/health").permitAll()
                        // Admin-only write endpoints on tariffs and discounts
                        .requestMatchers(HttpMethod.POST, "/api/tariffs", "/api/discounts").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/tariffs/**", "/api/discounts/**").hasRole("ADMIN")
                        // All other API endpoints require authentication
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll()
                )
                .httpBasic(basic -> basic.authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"code\":\"UNAUTHORIZED\",\"message\":\"Invalid username or password\"}");
                }))
                .exceptionHandling(ex -> ex.accessDeniedHandler((request, response, accessDeniedException) -> {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"code\":\"FORBIDDEN\",\"message\":\"Admin role required for this action\"}");
                }));
        return http.build();
    }
}