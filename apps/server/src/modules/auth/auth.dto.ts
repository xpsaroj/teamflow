import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  ValidateIf,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

function normalizedEmail({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function trimmed({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class EmailDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @Transform(normalizedEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

const verificationPattern =
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/;
export class VerificationDto {
  @ApiProperty({ writeOnly: true })
  @Matches(verificationPattern, { message: 'Invalid verification link' })
  token!: string;
}

export class LoginDto extends EmailDto {
  @ApiPropertyOptional({ writeOnly: true })
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @Matches(verificationPattern, { message: 'Invalid verification link' })
  token?: string;

  @ApiProperty({
    format: 'password',
    writeOnly: true,
    minLength: 1,
    maxLength: 72,
  })
  @IsString()
  @Length(1, 72)
  password!: string;
}

export class ProfileDto {
  @ApiProperty({ minLength: 1, maxLength: 80 })
  @Transform(trimmed)
  @IsString()
  @Length(1, 80)
  name!: string;
}

export class RegisterDto extends EmailDto {
  @ApiProperty({ writeOnly: true })
  @Matches(verificationPattern, { message: 'Invalid verification link' })
  token!: string;

  @ApiProperty({ minLength: 1, maxLength: 80 })
  @Transform(trimmed)
  @IsString()
  @Length(1, 80)
  name!: string;

  @ApiProperty({
    format: 'password',
    writeOnly: true,
    minLength: 15,
    maxLength: 72,
  })
  @IsString()
  @Length(15, 72)
  password!: string;
}

export const resetTokenPattern = /^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/;

export class ResetPasswordDto {
  @ApiProperty({ writeOnly: true })
  @IsString()
  @Matches(resetTokenPattern, { message: 'Invalid password reset token' })
  token!: string;

  @ApiProperty({
    format: 'password',
    writeOnly: true,
    minLength: 15,
    maxLength: 72,
  })
  @IsString()
  @Length(15, 72)
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty({
    format: 'password',
    writeOnly: true,
    minLength: 1,
    maxLength: 72,
  })
  @IsString()
  @Length(1, 72)
  currentPassword!: string;

  @ApiProperty({
    format: 'password',
    writeOnly: true,
    minLength: 15,
    maxLength: 72,
  })
  @IsString()
  @Length(15, 72)
  password!: string;
}
