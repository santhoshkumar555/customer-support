import { IsNotEmpty, IsString, IsUUID, MaxLength, MinLength, IsOptional } from 'class-validator';

export class SendMessageDto {
  @IsUUID('4', { message: 'ticketId must be a valid UUID' })
  ticketId: string;

  @IsString()
  @IsOptional()
  @MaxLength(5000, { message: 'Message content must not exceed 5000 characters' })
  content?: string;

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsUUID('4', { message: 'senderId must be a valid UUID' })
  senderId: string;
}
