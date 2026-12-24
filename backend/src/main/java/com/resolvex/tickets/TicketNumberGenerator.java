package com.resolvex.tickets;

import java.time.Year;
import java.time.ZoneOffset;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Generates sequential yearly ticket numbers formatted as RX-YYYY-NNNNNN.
 */
@Component
public class TicketNumberGenerator {

    private final TicketRepository ticketRepository;

    public TicketNumberGenerator(TicketRepository ticketRepository) {
        this.ticketRepository = ticketRepository;
    }

    public synchronized String nextTicketNumber() {
        int year = Year.now(ZoneOffset.UTC).getValue();
        String prefix = "RX-" + year + "-";

        Optional<Ticket> latest = ticketRepository.findTopByTicketNumberStartingWithOrderByTicketNumberDesc(prefix);
        long nextSeq = 1L;
        if (latest.isPresent()) {
            String number = latest.get().getTicketNumber();
            String suffix = number.substring(prefix.length());
            try {
                nextSeq = Long.parseLong(suffix) + 1L;
            } catch (NumberFormatException ignored) {
                nextSeq = ticketRepository.count() + 1L;
            }
        }

        String candidate = format(prefix, nextSeq);
        while (ticketRepository.existsByTicketNumber(candidate)) {
            nextSeq++;
            candidate = format(prefix, nextSeq);
        }
        return candidate;
    }

    private String format(String prefix, long sequence) {
        return String.format("%s%06d", prefix, sequence);
    }
}
