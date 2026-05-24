/**
 * API Service - Backend Integration
 * Connects frontend to Driver Intelligence backend
 */

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8787";

export interface ScanRequest {
  imageBase64: string;
  locale?: "en" | "de";
  userContext?: {
    city?: string;
  };
}

export interface ScanResult {
  verdict:
    | "parking_allowed"
    | "parking_restricted"
    | "no_parking"
    | "resident_only"
    | "unclear";
  summary: string;
  detectedText?: string;
  plainEnglishExplanation: string;
  timeRestrictions?: string[];
  locationRestrictions?: string[];
  confidence: "low" | "medium" | "high";
  warnings?: string[];
  userAdvice?: string;
}

export interface ScanResponse {
  status: "success" | "error";
  result?: ScanResult;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Scan parking sign image
 */
export const scanParkingSign = async (
  imageBase64: string,
  locale: "en" | "de" = "en",
): Promise<ScanResponse> => {
  try {
    const response = await fetch(`${API_URL}/api/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        imageBase64,
        locale,
        userContext: {
          city: "Berlin",
        },
      } as ScanRequest),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("API Error:", error);
    return {
      status: "error",
      error: {
        code: "network_error",
        message:
          error instanceof Error ? error.message : "Failed to connect to API",
      },
    };
  }
};

/**
 * Check backend health
 */
export const checkHealth = async (): Promise<{
  status: string;
  timestamp: string;
}> => {
  const response = await fetch(`${API_URL}/health`);
  return await response.json();
};
