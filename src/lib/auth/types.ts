export type AuthFormState = {
  error?: string;
  message?: string;
};

export type AuthFormAction = (
  previousState: AuthFormState,
  formData: FormData
) => Promise<AuthFormState>;
