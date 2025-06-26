export interface AppError {
  message: string
  code?: string
  details?: any
}

export class PokerApiError extends Error {
  public code?: string
  public details?: any

  constructor(message: string, code?: string, details?: any) {
    super(message)
    this.name = 'PokerApiError'
    this.code = code
    this.details = details
  }
}

export function handleApiError(error: unknown): AppError {
  if (error instanceof PokerApiError) {
    return {
      message: error.message,
      code: error.code,
      details: error.details
    }
  }

  if (error instanceof Error) {
    return {
      message: error.message,
    }
  }

  return {
    message: 'An unknown error occurred',
  }
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof Error && (
    error.message.includes('fetch') ||
    error.message.includes('network') ||
    error.message.includes('connection')
  )
}

export function getErrorMessage(error: unknown): string {
  const appError = handleApiError(error)
  return appError.message
} 