package com.campuscareer.events;

import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.TopicPartition;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaOperations;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;
import tools.jackson.core.JacksonException;

/**
 * What happens when handling a message fails:
 *   1. retry it 3 more times, 1 second apart (a short database hiccup fixes itself),
 *   2. still failing -> copy it to "classroom-events.DLT" (dead-letter topic) and move on,
 *      so one bad message never blocks all the messages behind it.
 * Messages that can never succeed (unreadable JSON, missing fields) skip the retries.
 *
 * Spring Boot plugs this CommonErrorHandler bean into every @KafkaListener automatically.
 */
@Configuration
public class KafkaConsumerConfig {

    @Bean
    DefaultErrorHandler kafkaErrorHandler(KafkaOperations<?, ?> template) {
        DeadLetterPublishingRecoverer toDeadLetter = new DeadLetterPublishingRecoverer(template,
                // same topic name + ".DLT"; partition -1 = let Kafka choose
                (record, ex) -> new TopicPartition(record.topic() + ".DLT", -1));
        DefaultErrorHandler handler = new DefaultErrorHandler(toDeadLetter, new FixedBackOff(1000L, 3L));
        handler.addNotRetryableExceptions(JacksonException.class, InvalidEventException.class);
        return handler;
    }

    /** Created at startup by KafkaAdmin, so failed messages always have somewhere to go. */
    @Bean
    NewTopic classroomEventsDeadLetterTopic(@Value("${campuscareer.kafka.classroom-topic}") String topic) {
        return TopicBuilder.name(topic + ".DLT").partitions(1).replicas(1).build();
    }
}
