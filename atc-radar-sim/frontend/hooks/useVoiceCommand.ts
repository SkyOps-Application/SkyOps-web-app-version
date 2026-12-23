/**
 * Voice Command Hook
 * Uses Web Speech API to recognize voice commands for ATC
 */

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { logger } from '@/lib/logger';

// Minimal typings for the Web Speech API (not included in TypeScript's DOM lib).
interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// Browser support never changes at runtime, so there is nothing to subscribe to.
const subscribeToSupport = () => () => {};

interface UseVoiceCommandOptions {
  onCommand?: (command: string) => void;
  onError?: (error: string) => void;
  language?: string;
}

export function useVoiceCommand(options: UseVoiceCommandOptions = {}) {
  const [isListening, setIsListening] = useState(false);
  const isSupported = useSyncExternalStore(
    subscribeToSupport,
    () => getSpeechRecognition() !== null,
    () => false // server render: assume unsupported
  );
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const optionsRef = useRef(options);
  
  // Update options ref when they change
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    // Check if browser supports Web Speech API
    const SpeechRecognition = getSpeechRecognition();
    
    logger.debug('🎤 Voice Command Hook: Checking Web Speech API support...');
    logger.debug('🎤 SpeechRecognition available:', !!SpeechRecognition);
    
    if (SpeechRecognition) {
      logger.debug('Web Speech API is supported');
      
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = optionsRef.current.language || 'en-US';
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        logger.debug('🎤 Recognition started');
        setIsListening(true);
        setTranscript('');
      };

      recognition.onresult = (event) => {
        logger.debug('🎤 Recognition result received');
        const result = event.results[0][0];
        const spokenText = result.transcript;
        const confidence = result.confidence;
        
        logger.debug('🎤 Transcript:', spokenText);
        logger.debug('🎤 Confidence:', confidence);
        
        setTranscript(spokenText);
        
        // Parse voice input to command
        const command = parseVoiceToCommand(spokenText);
        logger.debug('🎤 Parsed command:', command);
        
        if (command && optionsRef.current.onCommand) {
          optionsRef.current.onCommand(command);
        } else if (!command) {
          console.warn('⚠️ Could not parse command from transcript:', spokenText);
        }
      };

      recognition.onerror = (event) => {
        console.error('Recognition error:', event.error);
        setIsListening(false);
        if (optionsRef.current.onError) {
          optionsRef.current.onError(event.error);
        }
      };

      recognition.onend = () => {
        logger.debug('🎤 Recognition ended');
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    } else {
      console.error('Web Speech API is not supported in this browser');
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
      }
    };
  }, []);

  const startListening = () => {
    logger.debug('🎤 startListening called');
    logger.debug('🎤 recognitionRef.current:', !!recognitionRef.current);
    logger.debug('🎤 isListening:', isListening);
    
    if (recognitionRef.current && !isListening) {
      try {
        logger.debug('🎤 Attempting to start recognition...');
        recognitionRef.current.start();
        logger.debug('Recognition start() called successfully');
      } catch (error) {
        const err = error as { name?: string; message?: string } | undefined;
        console.error('Failed to start recognition:', error);
        console.error('Error name:', err?.name);
        console.error('Error message:', err?.message);
        
        // If already started, try to stop and restart
        if (err?.name === 'InvalidStateError') {
          logger.debug('🔄 Attempting to stop and restart...');
          try {
            recognitionRef.current?.stop();
            setTimeout(() => {
              try {
                recognitionRef.current?.start();
              } catch (e) {
                console.error('Failed to restart:', e);
              }
            }, 100);
          } catch (e) {
            console.error('Failed to stop:', e);
          }
        }
      }
    } else if (!recognitionRef.current) {
      console.error('Recognition not initialized');
    } else if (isListening) {
      console.warn('⚠️ Already listening');
    }
  };

  const stopListening = () => {
    logger.debug('🎤 stopListening called');
    if (recognitionRef.current && isListening) {
      try {
        recognitionRef.current.stop();
        logger.debug('Recognition stopped');
      } catch (error) {
        console.error('Failed to stop recognition:', error);
      }
    }
  };

  return {
    isListening,
    isSupported,
    transcript,
    startListening,
    stopListening,
  };
}

/**
 * Parse spoken text to ATC command format
 * Handles aviation phonetic alphabet and common ATC phraseology
 */
function parseVoiceToCommand(spokenText: string): string | null {
  const text = spokenText.toLowerCase().trim();
  
  // Extract callsign (e.g., "hotel victor november 123" -> "HVN123")
  const callsign = extractCallsign(text);
  if (!callsign) return null;
  
  // Parse command type and value
  let command = '';
  
  // Altitude commands
  if (text.includes('descend to')) {
    const alt = extractAltitude(text);
    if (alt) command = `${callsign} D${alt}`;
  }
  else if (text.includes('climb to')) {
    const alt = extractAltitude(text);
    if (alt) command = `${callsign} C${alt}`;
  }
  else if (text.includes('stop descend at') || text.includes('stop descent at')) {
    const alt = extractAltitude(text);
    if (alt) command = `${callsign} SD${alt}`;
  }
  else if (text.includes('stop climb at')) {
    const alt = extractAltitude(text);
    if (alt) command = `${callsign} SC${alt}`;
  }
  // Heading commands
  else if (text.includes('turn right') || text.includes('right turn')) {
    const hdg = extractHeading(text);
    if (hdg) command = `${callsign} R${hdg}`;
  }
  else if (text.includes('turn left') || text.includes('left turn')) {
    const hdg = extractHeading(text);
    if (hdg) command = `${callsign} L${hdg}`;
  }
  else if (text.includes('fly heading') || text.includes('heading')) {
    const hdg = extractHeading(text);
    if (hdg) command = `${callsign} F${hdg}`;
  }
  // Speed commands
  else if (text.includes('increase speed')) {
    const spd = extractSpeed(text);
    if (spd) command = `${callsign} IS${spd}`;
  }
  else if (text.includes('reduce speed') || text.includes('decrease speed')) {
    const spd = extractSpeed(text);
    if (spd) command = `${callsign} RS${spd}`;
  }
  // Mach commands
  else if (text.includes('increase mach')) {
    const mach = extractMach(text);
    if (mach) command = `${callsign} IM${mach}`;
  }
  else if (text.includes('reduce mach') || text.includes('decrease mach')) {
    const mach = extractMach(text);
    if (mach) command = `${callsign} RM${mach}`;
  }
  // Other commands
  else if (text.includes('identify') || text.includes('identified')) {
    command = `${callsign} ID`;
  }
  else if (text.includes('contact')) {
    command = `${callsign} CT`;
  }
  else if (text.includes('direct')) {
    const waypoint = extractWaypoint(text);
    if (waypoint) command = `${callsign} DR${waypoint}`;
  }
  
  return command || null;
}

/**
 * Extract callsign from spoken text
 * Handles phonetic alphabet (e.g., "hotel victor november") and shorthand (e.g., "hvn")
 */
function extractCallsign(text: string): string | null {
  const phoneticMap: { [key: string]: string } = {
    'alpha': 'A', 'bravo': 'B', 'charlie': 'C', 'delta': 'D', 'echo': 'E',
    'foxtrot': 'F', 'golf': 'G', 'hotel': 'H', 'india': 'I', 'juliet': 'J',
    'kilo': 'K', 'lima': 'L', 'mike': 'M', 'november': 'N', 'oscar': 'O',
    'papa': 'P', 'quebec': 'Q', 'romeo': 'R', 'sierra': 'S', 'tango': 'T',
    'uniform': 'U', 'victor': 'V', 'whiskey': 'W', 'xray': 'X', 'yankee': 'Y',
    'zulu': 'Z',
  };
  
  // Handle direct callsign format (e.g., "VJC793", "HVN123", "hvn 465")
  const directMatch = text.match(/\b([A-Z]{3}\s*\d{2,4})\b/i);
  if (directMatch) {
    return directMatch[1].replace(/\s+/g, '').toUpperCase();
  }
  
  // Handle shorthand like "hvn 465" or "vjc 793"
  const shorthandMatch = text.match(/\b([a-z]{2,3})\s+(\d{2,4})\b/i);
  if (shorthandMatch) {
    return (shorthandMatch[1] + shorthandMatch[2]).toUpperCase();
  }
  
  const words = text.split(/\s+/);
  let callsign = '';
  let numberPart = '';
  let foundNumber = false;
  
  // Extract phonetic letters
  for (let i = 0; i < Math.min(words.length, 10); i++) {
    const word = words[i];
    
    // Check if it's a phonetic letter
    if (phoneticMap[word]) {
      callsign += phoneticMap[word];
    }
    // Check if it's a multi-digit number (e.g., "465")
    else if (/^\d{2,4}$/.test(word)) {
      numberPart = word;
      foundNumber = true;
      break;
    }
    // Convert spoken numbers to digits
    else {
      const digit = spokenNumberToDigit(word);
      if (digit !== null) {
        numberPart += digit;
        foundNumber = true;
        // Continue collecting digits
      } else if (callsign.length > 0 && foundNumber) {
        // Stop if we've collected callsign + numbers
        break;
      } else if (callsign.length > 0) {
        // Stop if we've started the callsign and hit a non-phonetic word
        break;
      }
    }
  }
  
  return callsign + numberPart || null;
}

/**
 * Convert spoken numbers to digits (ICAO standard)
 */
function spokenNumberToDigit(word: string): string | null {
  const numberMap: { [key: string]: string } = {
    'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'tree': '3', 
    'four': '4', 'five': '5', 'six': '6', 'seven': '7', 
    'eight': '8', 'nine': '9', 'niner': '9',
  };
  return numberMap[word] || null;
}

/**
 * Extract altitude from spoken text
 */
function extractAltitude(text: string): string | null {
  // Match "flight level XXX" or "FL XXX"
  let match = text.match(/flight\s*level\s*(\d{2,3})/i) || text.match(/fl\s*(\d{2,3})/i);
  if (match) return match[1];
  
  // Match "XXX feet" or "X thousand feet"
  match = text.match(/(\d{1,2})\s*thousand/i);
  if (match) return match[1]; // Return shortened form (e.g., 90 for 9000ft)
  
  match = text.match(/(\d{4,5})\s*feet/i);
  if (match) {
    const feet = parseInt(match[1]);
    return Math.floor(feet / 100).toString(); // Convert to FL notation
  }
  
  // Match plain numbers after altitude keywords
  match = text.match(/(?:to|at)\s*(\d{2,3})\b/);
  if (match) return match[1];
  
  return null;
}

/**
 * Extract heading from spoken text
 */
function extractHeading(text: string): string | null {
  // Handle mishearing "two seven zero" as "to 70", "to seventy", etc.
  // Common speech recognition errors for headings
  const misheardPatterns = [
    /heading\s*to\s*(\d{2,3})/i,     // "heading to 70" -> 270
    /heading\s*too\s*(\d{2,3})/i,    // "heading too 70" -> 270
    /heading\s*2\s*(\d{2})/i,        // "heading 2 70" -> 270
  ];
  
  for (const pattern of misheardPatterns) {
    const match = text.match(pattern);
    if (match) {
      let hdg = match[1];
      // If it's a 2-digit number after "to", prepend "2"
      if (hdg.length === 2) {
        hdg = '2' + hdg;
      }
      return hdg.padStart(3, '0');
    }
  }
  
  // Match "heading XXX" or plain three-digit number
  const directMatch = text.match(/heading\s*(\d{3})/);
  if (directMatch) {
    return directMatch[1].padStart(3, '0');
  }
  
  // Match spoken numbers (e.g., "two seven zero")
  const words = text.split(/\s+/);
  let digits = '';
  let foundHeading = false;
  
  for (let i = 0; i < words.length; i++) {
    if (words[i] === 'heading') {
      foundHeading = true;
      continue;
    }
    if (foundHeading) {
      // Skip filler words
      if (words[i] === 'to' || words[i] === 'too') {
        continue;
      }
      
      const digit = spokenNumberToDigit(words[i]);
      if (digit !== null) {
        digits += digit;
        if (digits.length === 3) break;
      }
    }
  }
  
  return digits.length === 3 ? digits : null;
}

/**
 * Extract speed from spoken text
 */
function extractSpeed(text: string): string | null {
  const match = text.match(/(\d{3})\s*knots?|to\s*(\d{3})/);
  if (match) return match[1] || match[2];
  return null;
}

/**
 * Extract mach number from spoken text
 */
function extractMach(text: string): string | null {
  const match = text.match(/mach\s*(\d\.\d{1,2})|(\d\.\d{1,2})/);
  if (match) return match[1] || match[2];
  return null;
}

/**
 * Extract waypoint from spoken text
 */
function extractWaypoint(text: string): string | null {
  // Match "direct to XXX" or "direct XXX"
  const match = text.match(/direct\s*(?:to\s*)?([A-Z]{2,6})/i);
  if (match) return match[1].toUpperCase();
  return null;
}

