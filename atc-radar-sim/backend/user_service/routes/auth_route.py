
from flask import Blueprint, request, jsonify
from pydantic import ValidationError
from models.model_dto import LoginSchema, TokenSchema, ForgotPasswordSchema, ResetPasswordSchema
from services.auth_service import authenticate_user, create_access_token, create_reset_token, verify_reset_token
from services.user_service import get_user_by_email, update_password
from services.redis_service import RedisService

from datetime import datetime, timezone

from utils.errors import UnauthorizedException, BadRequestException

auth_bp = Blueprint('auth', __name__)

@auth_bp.route("/oauth/token", methods=["POST"])
def login():
    content_type = request.headers.get('Content-Type', '')
    if 'application/x-www-form-urlencoded' in content_type:
        login_data = {
            "email": request.form.get("username"),  # OAuth uses 'username' 
            "password": request.form.get("password")
        }
    else: 
        login_data = request.get_json() or {}
        
    login_schema = LoginSchema.model_validate(login_data)
    
    user = authenticate_user(login_schema.email, login_schema.password)
    if not user:
        raise UnauthorizedException("Invalid credentials")
    
    # Create access token with standard OAuth claims
    token_data = {
        "sub": user.id,
        "name": user.last_name,
        "iss": "skyops-api", 
        "iat": datetime.now(timezone.utc), 
    }
    
    access_token = create_access_token(
        data=token_data, 
    )
    
    token = TokenSchema(
        access_token=access_token,
        token_type="bearer"
    )
    
    response_data = token.model_dump()
    
    return jsonify(response_data), 200

@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json() or {}
    schema = ForgotPasswordSchema(**data)
    
    user = get_user_by_email(schema.email)
    if not user:
        return jsonify({"message": "If this email is registered, a password reset link has been sent."}), 200

    redis_service = RedisService()
    email_task = {
        "type": "PASSWORD_RESET",
        "email": user.email,
        "first_name": user.first_name,
        "reset_token": create_reset_token(user)
    }
    redis_service.add_to_queue("notification_queue", email_task)
    
    return jsonify({"message": "If this email is registered, a password reset link has been sent."}), 200

@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json() or {}
    schema = ResetPasswordSchema(**data)
    
    user = verify_reset_token(schema.token)
    if not user:
        raise BadRequestException("This reset link is invalid or has expired. Please request a new one.")

    update_password(user.id, schema.new_password)
    
    return jsonify({"message": "Password updated successfully"}), 200

