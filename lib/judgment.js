/**
 * Judgment Normalization Module
 *
 * Converts raw LLM output into a trusted internal representation.
 * This is where we stop trusting the model blindly.
 * Pure validation - no heuristics, no policy logic.
 */

const VALID_RISKS = ['LOW', 'MEDIUM', 'HIGH'];

/**
 * @typedef {Object} Judgment
 * @property {'LOW' | 'MEDIUM' | 'HIGH'} risk
 * @property {string[]} issues
 * @property {string} summary
 */

/**
 * Parse and validate LLM response into a Judgment
 * @param {string} raw - Raw LLM response text
 * @returns {{ok: boolean, judgment?: Judgment, error?: string}}
 */
function parseJudgment(raw) {
  if (!raw || typeof raw !== 'string') {
    return {
      ok: false,
      error: 'Empty or invalid LLM response'
    };
  }

  // Try to extract JSON from the response
  // LLMs sometimes wrap JSON in markdown code blocks
  let jsonStr = raw.trim();

  // Remove markdown code block if present
  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1].trim();
  }

  // Try to find JSON object in the response
  const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      ok: false,
      error: 'No JSON object found in LLM response'
    };
  }

  jsonStr = jsonMatch[0];

  // Parse JSON
  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err.message}`
    };
  }

  // Validate required fields

  // Risk field
  if (!parsed.risk) {
    return {
      ok: false,
      error: 'Missing required field: risk'
    };
  }

  const normalizedRisk = String(parsed.risk).toUpperCase();
  if (!VALID_RISKS.includes(normalizedRisk)) {
    return {
      ok: false,
      error: `Invalid risk value: ${parsed.risk}. Must be LOW, MEDIUM, or HIGH`
    };
  }

  // Issues field
  if (!Array.isArray(parsed.issues)) {
    return {
      ok: false,
      error: 'Field "issues" must be an array'
    };
  }

  // Validate all issues are strings
  for (let i = 0; i < parsed.issues.length; i++) {
    if (typeof parsed.issues[i] !== 'string') {
      return {
        ok: false,
        error: `issues[${i}] must be a string`
      };
    }
  }

  // Summary field
  if (typeof parsed.summary !== 'string') {
    return {
      ok: false,
      error: 'Field "summary" must be a string'
    };
  }

  return {
    ok: true,
    judgment: {
      risk: normalizedRisk,
      issues: parsed.issues,
      summary: parsed.summary
    }
  };
}

module.exports = { parseJudgment, VALID_RISKS };
