package com.campuscareer.ai;

import com.campuscareer.ai.AiDtos.DraftResult;
import com.campuscareer.ai.AiDtos.ParsedResume;
import com.campuscareer.ai.AiDtos.QaAnswer;
import com.campuscareer.ai.AiDtos.QaChunk;
import com.campuscareer.ai.AiDtos.ReferralDraftRequest;

import java.util.List;

/**
 * What the backend needs from "the AI". An interface (Adapter pattern): the rest of the app does not know
 * it is HTTP to a Python service, so tests can use a fake and the service can be swapped later.
 * Every method throws AiUnavailableException when the AI cannot answer.
 */
public interface AiClient {

    ParsedResume parseResume(String resumeText);

    /** One vector per input text, same order. */
    List<float[]> embed(List<String> texts);

    QaAnswer answer(String question, List<QaChunk> chunks);

    DraftResult draftReferral(ReferralDraftRequest request);

    /** Never throws: returns null when the service cannot be reached. */
    AiDtos.AiHealth health();
}
