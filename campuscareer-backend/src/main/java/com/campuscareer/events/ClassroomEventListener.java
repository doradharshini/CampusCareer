package com.campuscareer.events;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads the "classroom-events" topic. Like a @RestController, but the "requests" come from Kafka.
 *
 * groupId: all copies of campuscareer-backend share one consumer group, so each message is handled by
 * ONE of them (the topic's partitions are shared out). A different group would get its own copy of every message.
 *
 * After this method returns normally, Spring commits the offset ("we are done up to here").
 * If it throws, the error handler in KafkaConsumerConfig retries and finally sends it to the dead-letter topic.
 */
@Component
public class ClassroomEventListener {

    private static final Logger log = LoggerFactory.getLogger(ClassroomEventListener.class);

    private final ClassroomEventHandler handler;
    private final JsonMapper json;

    public ClassroomEventListener(ClassroomEventHandler handler, JsonMapper json) {
        this.handler = handler;
        this.json = json;
    }

    @KafkaListener(topics = "${campuscareer.kafka.classroom-topic}", groupId = "campuscareer-backend")
    public void onMessage(ConsumerRecord<String, String> record) {
        ClassroomEvent event = json.readValue(record.value(), ClassroomEvent.class); // bad JSON -> JacksonException -> DLT
        boolean handledNow = handler.handle(event);
        log.info("{} event {} type={} partition={} offset={}", handledNow ? "Handled" : "Duplicate",
                event.eventId(), event.type(), record.partition(), record.offset());
    }
}
