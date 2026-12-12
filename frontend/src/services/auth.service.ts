import { AuthResponse } from '../types/api.types';
import { apiClient, extractApiErrorMessage } from './api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to sign in'));
  }
}

export async function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to create account'));
  }
}
