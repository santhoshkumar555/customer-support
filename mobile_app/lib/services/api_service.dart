import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter/foundation.dart';

class ApiService {
  static final String baseUrl = kIsWeb ? 'http://localhost:3000' : 'http://10.0.2.2:3000';
  final Dio dio;
  final FlutterSecureStorage secureStorage;

  // Private constructor for singleton
  ApiService._internal()
      : dio = Dio(BaseOptions(
          baseUrl: baseUrl,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(seconds: 10),
        )),
        secureStorage = const FlutterSecureStorage() {
    _initializeInterceptor();
  }

  static final ApiService _instance = ApiService._internal();

  factory ApiService() => _instance;

  void _initializeInterceptor() {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await secureStorage.read(key: 'jwt_token');
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (DioException error, handler) {
          // Additional error handling can be placed here
          return handler.next(error);
        },
      ),
    );
  }
}

// Global instance for easy access across the app
final apiService = ApiService();
final dio = apiService.dio;
