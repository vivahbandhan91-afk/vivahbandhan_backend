import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const DOCUMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const IMAGE_UPLOAD_OPTIONS: MulterOptions = {
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, callback) => {
    const mime = String(file?.mimetype || '').toLowerCase();
    if (!IMAGE_MIME_TYPES.has(mime)) {
      return callback(
        new BadRequestException(
          'Invalid file type. Only JPG, PNG, and WebP images are allowed (max 5MB).',
        ),
        false,
      );
    }
    callback(null, true);
  },
};

export const IMAGE_OR_PDF_UPLOAD_OPTIONS: MulterOptions = {
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, callback) => {
    const mime = String(file?.mimetype || '').toLowerCase();
    if (!DOCUMENT_MIME_TYPES.has(mime)) {
      return callback(
        new BadRequestException(
          'Invalid file type. Only JPG, PNG, WebP, or PDF files are allowed (max 5MB).',
        ),
        false,
      );
    }
    callback(null, true);
  },
};
