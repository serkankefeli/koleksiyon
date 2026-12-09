import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = '/api';

  constructor(private readonly http: HttpClient) {}

  get<T = any>(path: string, params?: Record<string, any>) {
    let httpParams = new HttpParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http.get<T>(`${this.baseUrl}${path}`, { params: httpParams });
  }

  post<T = any>(path: string, body?: any) {
    return this.http.post<T>(`${this.baseUrl}${path}`, body ?? {});
  }

  put<T = any>(path: string, body?: any) {
    return this.http.put<T>(`${this.baseUrl}${path}`, body ?? {});
  }

  delete<T = any>(path: string) {
    return this.http.delete<T>(`${this.baseUrl}${path}`);
  }
}
