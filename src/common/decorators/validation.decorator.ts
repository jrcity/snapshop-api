import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export function IsNigerianPhoneNumber(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNigerianPhoneNumber',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, _args: ValidationArguments) {
          return (
            typeof value === 'string' &&
            /^(\+234|234|0)[789][01]\d{8}$/.test(value)
          );
        },
        defaultMessage(_args: ValidationArguments) {
          return 'Phone number must be a valid Nigerian phone number';
        },
      },
    });
  };
}

export function IsValidImageFile(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isValidImageFile',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, _args: ValidationArguments) {
          if (!value) return false;
          const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
          const maxSize = 5 * 1024 * 1024; // 5MB

          return (
            allowedMimeTypes.includes(value.mimetype) && value.size <= maxSize
          );
        },
        defaultMessage(_args: ValidationArguments) {
          return 'File must be a valid image (JPEG, PNG, WebP) and less than 5MB';
        },
      },
    });
  };
}
