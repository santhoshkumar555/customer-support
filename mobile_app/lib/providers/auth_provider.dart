import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:dio/dio.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import '../services/api_service.dart';

class AuthProvider extends ChangeNotifier {
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  bool _isAuthenticated = false;
  bool _isLoading = false;
  String? _errorMessage;

  bool get isAuthenticated => _isAuthenticated;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;

  AuthProvider() {
    _checkAuthStatus();
  }

  Future<void> _checkAuthStatus() async {
    final token = await _storage.read(key: 'jwt_token');
    _isAuthenticated = token != null;
    notifyListeners();
  }

  Future<bool> login(String email, String password) async {
    _setLoading(true);
    try {
      final response = await dio.post('/auth/login', data: {
        'email': email,
        'password': password,
      });

      final token = response.data['accessToken'];
      if (token != null) {
        await _storage.write(key: 'jwt_token', value: token);
        _isAuthenticated = true;
        _errorMessage = null;

        try {
          final messaging = FirebaseMessaging.instance;
          await messaging.requestPermission();
          final fcmToken = await messaging.getToken();
          if (fcmToken != null) {
            await dio.patch('/users/fcm-token', data: {'fcmToken': fcmToken});
          }
        } catch (e) {
          debugPrint('FCM setup failed: $e');
        }

        notifyListeners();
        return true;
      }
      return false;
    } on DioException catch (e) {
      String msg = e.message ?? 'Login failed';
      if (e.response?.data != null && e.response?.data['message'] != null) {
        final messageData = e.response!.data['message'];
        if (messageData is List) {
          msg = messageData.join('\n');
        } else {
          msg = messageData.toString();
        }
      }
      _errorMessage = msg;
      return false;
    } finally {
      _setLoading(false);
    }
  }

  Future<bool> register(String email, String password) async {
    _setLoading(true);
    try {
      // First register the user
      await dio.post('/auth/register', data: {
        'email': email,
        'password': password,
      });
      
      // Auto-login after successful registration
      return await login(email, password);
    } on DioException catch (e) {
      String msg = e.message ?? 'Registration failed';
      if (e.response?.data != null && e.response?.data['message'] != null) {
        final messageData = e.response!.data['message'];
        if (messageData is List) {
          msg = messageData.join('\n');
        } else {
          msg = messageData.toString();
        }
      }
      _errorMessage = msg;
      return false;
    } finally {
      _setLoading(false);
    }
  }

  Future<void> logout() async {
    try {
      if (_isAuthenticated) {
        await dio.patch('/users/fcm-token', data: {'fcmToken': ''});
      }
    } catch (_) {}

    await _storage.delete(key: 'jwt_token');
    _isAuthenticated = false;
    _errorMessage = null;
    notifyListeners();
  }

  void _setLoading(bool value) {
    _isLoading = value;
    notifyListeners();
  }
}
