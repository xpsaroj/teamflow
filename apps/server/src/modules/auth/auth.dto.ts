import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

function normalizedEmail({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function trimmed({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class EmailDto {
  @Transform(normalizedEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class LoginDto extends EmailDto {
  @IsString()
  @Length(1, 72)
  password!: string;
}

export class ProfileDto {
  @Transform(trimmed)
  @IsString()
  @Length(1, 80)
  name!: string;
}

export class RegisterDto extends EmailDto {
  @Transform(trimmed)
  @IsString()
  @Length(1, 80)
  name!: string;

  @IsString()
  @Length(15, 72)
  password!: string;
}

export const resetTokenPattern = /^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/;

export class ResetPasswordDto {
  @IsString()
  @Matches(resetTokenPattern, { message: 'Invalid password reset token' })
  token!: string;

  @IsString()
  @Length(15, 72)
  password!: string;
}

export class ChangePasswordDto {
  @IsString()
  @Length(1, 72)
  currentPassword!: string;

  @IsString()
  @Length(15, 72)
  password!: string;
}
