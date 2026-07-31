/**
 * Transcript Validator.
 *
 * Validates and cleans transcription output.
 * Detects empty, short, duplicate, and noisy transcripts.
 * Returns typed validation results.
 */

import type {
  TranscriptValidation,
  TranscriptRejectionReason,
} from '../../shared/types/audio.types';

/** Default thresholds */
const MIN_LENGTH = 2;
const MIN_CONFIDENCE = 0.3;
const MAX_REPEATED_WORDS = 5;
const DUPLICATE_WINDOW_MS = 5_000;

/** Replacement character (U+FFFD) */
const REPLACEMENT_CHAR = '�';

/** Null byte */
const NULL_CHAR = '\0';

export class TranscriptValidator {
  /** Recent transcripts for duplicate detection */
  private recentTexts: Array<{ text: string; timestamp: number }> = [];

  /** Maximum recent entries to track */
  private maxRecent = 20;

  /**
   * Validate a transcript segment.
   */
  validate(text: string, confidence: number, timestamp: number): TranscriptValidation {
    const reasons: TranscriptRejectionReason[] = [];
    let cleaned = text.trim();

    // Check empty
    if (!cleaned) {
      reasons.push('empty');
      return { valid: false, cleaned: '', reasons };
    }

    // Check invalid UTF-8 (null bytes or replacement characters)
    if (cleaned.includes(REPLACEMENT_CHAR) || cleaned.includes(NULL_CHAR)) {
      reasons.push('invalid-utf8');
    }

    // Check too short
    if (cleaned.length < MIN_LENGTH) {
      reasons.push('too-short');
    }

    // Check low confidence
    if (confidence < MIN_CONFIDENCE) {
      reasons.push('low-confidence');
    }

    // Check excessive repetition
    if (this.hasExcessiveRepetition(cleaned)) {
      reasons.push('excessive-repetition');
    }

    // Check duplicate
    if (this.isDuplicate(cleaned, timestamp)) {
      reasons.push('duplicate');
    }

    // Clean the transcript
    cleaned = this.clean(cleaned);

    // Track for duplicate detection
    if (cleaned.length > 0) {
      this.recentTexts.push({ text: cleaned.toLowerCase(), timestamp });
      if (this.recentTexts.length > this.maxRecent) {
        this.recentTexts.shift();
      }
    }

    return {
      valid: reasons.length === 0,
      cleaned,
      reasons,
    };
  }

  /**
   * Reset recent text tracking (e.g., on new session).
   */
  reset(): void {
    this.recentTexts = [];
  }

  // ─── Private ────────────────────────────────────────────────

  /**
   * Check for excessive word repetition.
   */
  private hasExcessiveRepetition(text: string): boolean {
    const words = text.toLowerCase().split(/\s+/);
    if (words.length < MAX_REPEATED_WORDS) return false;

    let consecutiveCount = 1;
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) {
        consecutiveCount++;
        if (consecutiveCount >= MAX_REPEATED_WORDS) return true;
      } else {
        consecutiveCount = 1;
      }
    }

    return false;
  }

  /**
   * Check for duplicate text within the time window.
   */
  private isDuplicate(text: string, timestamp: number): boolean {
    const normalized = text.toLowerCase().trim();

    return this.recentTexts.some((entry) => {
      const withinWindow = timestamp - entry.timestamp < DUPLICATE_WINDOW_MS;
      const isMatch = entry.text === normalized;
      return withinWindow && isMatch;
    });
  }

  /**
   * Clean the transcript text.
   */
  private clean(text: string): string {
    return (
      text
        // Normalize whitespace
        .replace(/\s+/g, ' ')
        // Remove leading/trailing whitespace
        .trim()
        // Remove null bytes
        .split(NULL_CHAR)
        .join('')
        // Remove replacement characters
        .split(REPLACEMENT_CHAR)
        .join('')
    );
  }
}
