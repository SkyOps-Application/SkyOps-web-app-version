"""
Unit tests for auth_service module
"""
import pytest
from unittest.mock import MagicMock, patch
import datetime
import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Set environment variable for tests
os.environ['SECRET_KEY'] = 'test-secret-key-for-testing'


class TestCreateAccessToken:
    """Tests for create_access_token function"""

    def test_create_access_token_returns_string(self):
        """create_access_token should return a JWT string"""
        from services.auth_service import create_access_token
        
        token = create_access_token({'sub': 'user123'})
        
        assert isinstance(token, str)
        assert len(token) > 0

    def test_create_access_token_with_custom_expiry(self):
        """create_access_token should accept custom expiry"""
        from services.auth_service import create_access_token
        
        expires = datetime.timedelta(minutes=30)
        token = create_access_token({'sub': 'user123'}, expires_delta=expires)
        
        assert isinstance(token, str)

    def test_create_access_token_encodes_data(self):
        """create_access_token should encode the provided data"""
        from services.auth_service import create_access_token, decode_token
        
        data = {'sub': 'user123', 'custom': 'value'}
        token = create_access_token(data)
        decoded = decode_token(token)
        
        assert decoded.get('sub') == 'user123'
        assert decoded.get('custom') == 'value'


class TestDecodeToken:
    """Tests for decode_token function"""

    def test_decode_token_valid(self):
        """decode_token should correctly decode a valid token"""
        from services.auth_service import create_access_token, decode_token
        
        token = create_access_token({'sub': 'user123'})
        decoded = decode_token(token)
        
        assert decoded.get('sub') == 'user123'
        assert 'error' not in decoded

    def test_decode_token_invalid(self):
        """decode_token should return error for invalid token"""
        from services.auth_service import decode_token
        
        decoded = decode_token('invalid.token.here')
        
        assert 'error' in decoded

    def test_decode_token_expired(self):
        """decode_token should return error for expired token"""
        from services.auth_service import create_access_token, decode_token
        
        # Create a token that expires immediately
        expires = datetime.timedelta(seconds=-1)
        token = create_access_token({'sub': 'user123'}, expires_delta=expires)
        decoded = decode_token(token)
        
        assert 'error' in decoded
        assert decoded['error'] == 'Token expired'


class TestAuthenticateUser:
    """Tests for authenticate_user function"""

    @patch('services.auth_service.db_session')
    def test_authenticate_user_not_found(self, mock_db):
        """authenticate_user should return None for non-existent user"""
        from services.auth_service import authenticate_user

        mock_session = MagicMock()
        mock_db.return_value = mock_session
        mock_session.query.return_value.filter.return_value.first.return_value = None

        result = authenticate_user('nonexistent@example.com', 'password')
        
        assert result is None

    @patch('services.auth_service.db_session')
    @patch('services.auth_service.hash_password')
    def test_authenticate_user_wrong_password(self, mock_hash, mock_db):
        """authenticate_user should return None for wrong password"""
        from services.auth_service import authenticate_user

        mock_session = MagicMock()
        mock_db.return_value = mock_session

        mock_user = MagicMock()
        mock_user.password_hash = 'correct_hash'
        mock_session.query.return_value.filter.return_value.first.return_value = mock_user

        mock_hash.return_value = 'wrong_hash'

        result = authenticate_user('test@example.com', 'wrongpassword')
        
        assert result is None

    @patch('services.auth_service.db_session')
    @patch('services.auth_service.hash_password')
    def test_authenticate_user_success(self, mock_hash, mock_db):
        """authenticate_user should return user for correct credentials"""
        from services.auth_service import authenticate_user

        mock_session = MagicMock()
        mock_db.return_value = mock_session

        mock_user = MagicMock()
        mock_user.email = 'test@example.com'
        mock_user.password_hash = 'correct_hash'
        mock_session.query.return_value.filter.return_value.first.return_value = mock_user

        mock_hash.return_value = 'correct_hash'

        result = authenticate_user('test@example.com', 'correctpassword')
        
        assert result is not None
        assert result.email == 'test@example.com'


class TestJwtRequired:
    """Tests for jwt_required decorator"""

    def test_jwt_required_decorator_exists(self):
        """jwt_required decorator should exist and be callable"""
        from services.auth_service import jwt_required
        
        assert callable(jwt_required)

    def test_jwt_required_preserves_function_name(self):
        """jwt_required should preserve the original function name"""
        from services.auth_service import jwt_required
        
        @jwt_required
        def test_function():
            pass
        
        assert test_function.__name__ == 'test_function'


class TestApiKeyRequired:
    """Tests for api_key_required decorator"""

    def test_api_key_required_decorator_exists(self):
        """api_key_required decorator should exist and be callable"""
        from services.auth_service import api_key_required
        
        assert callable(api_key_required)

    def test_api_key_required_preserves_function_name(self):
        """api_key_required should preserve the original function name"""
        from services.auth_service import api_key_required
        
        @api_key_required
        def test_function():
            pass
        
        assert test_function.__name__ == 'test_function'


class TestPasswordResetToken:
    """Tests for create_reset_token / verify_reset_token"""

    def _user(self, password_hash='hashed_password'):
        user = MagicMock()
        user.id = '123'
        user.password_hash = password_hash
        return user

    def _mock_lookup(self, mock_db, user):
        session = MagicMock()
        session.query.return_value.filter.return_value.first.return_value = user
        mock_db.return_value = session

    @patch('services.auth_service.db_session')
    def test_valid_token_returns_user(self, mock_db):
        from services.auth_service import create_reset_token, verify_reset_token

        user = self._user()
        self._mock_lookup(mock_db, user)

        assert verify_reset_token(create_reset_token(user)) is user

    @patch('services.auth_service.db_session')
    def test_token_rejected_after_password_change(self, mock_db):
        from services.auth_service import create_reset_token, verify_reset_token

        token = create_reset_token(self._user('old_hash'))
        self._mock_lookup(mock_db, self._user('new_hash'))

        assert verify_reset_token(token) is None

    @patch('services.auth_service.db_session')
    def test_expired_token_rejected(self, mock_db):
        from services.auth_service import create_reset_token, verify_reset_token

        user = self._user()
        self._mock_lookup(mock_db, user)
        past = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=1)
        with patch('services.auth_service.datetime') as mock_dt:
            mock_dt.datetime.now.return_value = past
            mock_dt.timezone = datetime.timezone
            mock_dt.timedelta = datetime.timedelta
            token = create_reset_token(user)

        assert verify_reset_token(token) is None

    def test_access_token_cannot_reset_password(self):
        from services.auth_service import create_access_token, verify_reset_token

        assert verify_reset_token(create_access_token({'sub': '123'})) is None

    def test_reset_token_is_not_an_access_token(self):
        from services.auth_service import create_reset_token, decode_token

        assert 'error' in decode_token(create_reset_token(self._user()))

    def test_garbage_token_rejected(self):
        from services.auth_service import verify_reset_token

        assert verify_reset_token('not-a-token') is None
