package com.campuscareer.ai;

import com.campuscareer.ai.AiDtos.AiHealth;
import com.campuscareer.ai.AiDtos.DraftResult;
import com.campuscareer.ai.AiDtos.EmbedRequest;
import com.campuscareer.ai.AiDtos.EmbedResponse;
import com.campuscareer.ai.AiDtos.ParsedResume;
import com.campuscareer.ai.AiDtos.QaAnswer;
import com.campuscareer.ai.AiDtos.QaChunk;
import com.campuscareer.ai.AiDtos.QaRequest;
import com.campuscareer.ai.AiDtos.ReferralDraftRequest;
import com.campuscareer.ai.AiDtos.ResumeParseRequest;
import com.campuscareer.common.AiUnavailableException;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * Talks to the Python AI service over HTTP with Spring's RestClient.
 * Every call: has a timeout, sends the shared internal token, is timed and logged to ai_call_log,
 * and turns any failure into AiUnavailableException (which becomes a 503).
 */
@Component
@EnableConfigurationProperties(AiProperties.class)
public class HttpAiClient implements AiClient {

    private static final String TOKEN_HEADER = "X-Internal-Token";

    private final RestClient http;
    private final AiCallRecorder recorder;

    public HttpAiClient(AiProperties properties, AiCallRecorder recorder) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.connectTimeout());
        factory.setReadTimeout(properties.readTimeout()); // an LLM call can take a while, but not forever
        // RestClient.builder() registers JSON (Jackson) conversion by itself when Jackson is on the classpath.
        this.http = RestClient.builder()
                .baseUrl(properties.baseUrl())
                .requestFactory(factory)
                .defaultHeader(TOKEN_HEADER, properties.internalToken())
                .build();
        this.recorder = recorder;
    }

    @Override
    public ParsedResume parseResume(String resumeText) {
        return call("resume_parse", ParsedResume::mode,
                () -> post("/v1/resume/parse", new ResumeParseRequest(resumeText), ParsedResume.class));
    }

    @Override
    public List<float[]> embed(List<String> texts) {
        EmbedResponse response = call("embed", EmbedResponse::provider,
                () -> post("/v1/embed", new EmbedRequest(texts), EmbedResponse.class));
        if (response.vectors() == null || response.vectors().size() != texts.size()) {
            throw new AiUnavailableException("Embedding count does not match input count", null);
        }
        return response.vectors();
    }

    @Override
    public QaAnswer answer(String question, List<QaChunk> chunks) {
        return call("qa_answer", QaAnswer::mode,
                () -> post("/v1/qa/answer", new QaRequest(question, chunks), QaAnswer.class));
    }

    @Override
    public DraftResult draftReferral(ReferralDraftRequest request) {
        return call("referral_draft", DraftResult::mode,
                () -> post("/v1/referral/draft", request, DraftResult.class));
    }

    @Override
    public AiHealth health() {
        try {
            return http.get().uri("/health").retrieve().body(AiHealth.class);
        } catch (RestClientException e) {
            return null;
        }
    }

    private <T> T post(String path, Object body, Class<T> type) {
        T result = http.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(type);
        if (result == null) {
            throw new AiUnavailableException("Empty response from AI service " + path, null);
        }
        return result;
    }

    /** Times the call and records success or failure, then returns or rethrows. */
    private <T> T call(String feature, Function<T, String> modeOf, Supplier<T> action) {
        long start = System.nanoTime();
        try {
            T result = action.get();
            recorder.record(feature, modeOf.apply(result), true, elapsedMs(start), null);
            return result;
        } catch (AiUnavailableException e) {
            recorder.record(feature, null, false, elapsedMs(start), e.getMessage());
            throw e;
        } catch (RestClientException e) {
            recorder.record(feature, null, false, elapsedMs(start), e.getMessage());
            throw new AiUnavailableException("AI call " + feature + " failed: " + e.getMessage(), e);
        }
    }

    private static long elapsedMs(long startNanos) {
        return (System.nanoTime() - startNanos) / 1_000_000;
    }
}
