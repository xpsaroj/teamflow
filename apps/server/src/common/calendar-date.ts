import { BadRequestException } from '@nestjs/common';

export function utcDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function calendarDate(
  input: string | null | undefined,
  current: Date | null,
): Date | null {
  if (input === undefined) input = current ? utcDate(current) : null;
  if (input === null) return null;
  const date = new Date(input + 'T00:00:00.000Z');
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() < 1 ||
    utcDate(date) !== input
  ) {
    throw new BadRequestException('Choose a valid calendar date');
  }
  return date;
}
