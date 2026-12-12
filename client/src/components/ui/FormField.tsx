import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { ZodSchema } from 'zod';
import { ApiError } from '../../services/api';

interface FieldLabelProps {
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const FieldLabel: React.FC<FieldLabelProps> = ({
  htmlFor,
  required = false,
  children,
  className = 'block text-xs font-medium text-[#9BB3A4] mb-1.5',
}) => (
  <label htmlFor={htmlFor} className={className}>
    <span>{children}</span>
    {required && (
      <span className="text-red-500 ml-1 font-bold" aria-hidden="true" title="Required field">
        *
      </span>
    )}
  </label>
);

export const FieldError: React.FC<{ error?: string }> = ({ error }) => {
  if (!error) return null;
  return (
    <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1 font-medium" role="alert">
      <AlertCircle className="w-3 h-3 shrink-0" />
      <span>{error}</span>
    </p>
  );
};

export function fieldInputClass(hasError?: boolean | string, extra = ''): string {
  return `ft-input ${
    hasError ? '!border-red-500/80 focus:!border-red-400 focus:!ring-red-500/25' : ''
  } ${extra}`.trim();
}

export function validateWithZod<T>(
  schema: ZodSchema<T>,
  payload: unknown
):
  | { success: true; data: T }
  | { success: false; fieldErrors: Record<string, string>; messages: string[]; firstMessage: string } {
  const result = schema.safeParse(payload);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const fieldErrors: Record<string, string> = {};
  const messages: string[] = [];
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
    if (!messages.includes(issue.message)) {
      messages.push(issue.message);
    }
  }
  return {
    success: false,
    fieldErrors,
    messages,
    firstMessage: messages[0] || 'Please review the highlighted required fields.',
  };
}

export function extractApiError(err: unknown, fallback = 'Request could not be completed.'): {
  message: string;
  details: string[];
  fieldErrors: Record<string, string>;
} {
  if (err instanceof ApiError) {
    const details = (err.details || []).map((d) => d.message).filter(Boolean);
    return {
      message: err.message || fallback,
      details: details.length > 1 ? details : [],
      fieldErrors: err.fieldErrors || {},
    };
  }
  if (err instanceof Error) {
    return { message: err.message || fallback, details: [], fieldErrors: {} };
  }
  return { message: fallback, details: [], fieldErrors: {} };
}
