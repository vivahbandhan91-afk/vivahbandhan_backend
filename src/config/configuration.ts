export default () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  apiPrefix: process.env.API_PREFIX || 'api',
    database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    username: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'vivah_bandhan_db',
    synchronize: process.env.DB_SYNCHRONIZE === 'true',
    logging: process.env.DB_LOGGING === 'true',
    ssl: process.env.DB_SSL === 'true',
  },
  adminJwt: {
    secret: process.env.JWT_ADMIN_SECRET || 'vivah_bandhan_super_secret_admin_jwt_key_2026_!@#$%^',
    expiresIn: process.env.JWT_ADMIN_EXPIRES_IN || '1d',
  },
  defaultAdmin: {
    name: process.env.DEFAULT_ADMIN_NAME || 'Super Admin',
    email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@vivahbandhan.com',
    password: process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@123456',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465', 10),
    user: process.env.SMTP_USER || 'vivahbandhan91@gmail.com',
    pass: process.env.SMTP_PASS || '',
  },
  userJwt: {
    secret: process.env.JWT_USER_SECRET || 'vivah_bandhan_user_secret_jwt_key_2026',
    expiresIn: process.env.JWT_USER_EXPIRES_IN || '30d',
  },
  vendorJwt: {
    secret: process.env.JWT_VENDOR_SECRET || 'vivah_bandhan_vendor_secret_jwt_key_2026',
    expiresIn: process.env.JWT_VENDOR_EXPIRES_IN || '30d',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  cashfree: {
    appId: process.env.CASHFREE_APP_ID || '',
    secretKey: process.env.CASHFREE_SECRET_KEY || '',
    apiVersion: process.env.CASHFREE_API_VERSION || '2023-08-01',
    env: process.env.CASHFREE_ENV || 'TEST',
    baseUrl:
      process.env.CASHFREE_ENV === 'PROD'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg',
  },
  sms: {
    entityId: process.env.AIRTEL_SMS_ENTITY_ID || '1001080985528431266',
    senderId: process.env.AIRTEL_SMS_SENDER_ID || 'KLYNUS',
    templateId: process.env.AIRTEL_SMS_TEMPLATE_ID || '1077534690009028657',
    apiUrl:
      process.env.AIRTEL_SMS_API_URL || 'https://iqsms.airtel.in/api/v1/send-sms',
    apiKey: process.env.AIRTEL_SMS_API_KEY || '',
    customerId: process.env.AIRTEL_SMS_CUSTOMER_ID || '',
    username: process.env.AIRTEL_SMS_USERNAME || '',
    password: process.env.AIRTEL_SMS_PASSWORD || '',
    messageType: process.env.AIRTEL_SMS_MESSAGE_TYPE || 'SERVICE_IMPLICIT',
  },
});

