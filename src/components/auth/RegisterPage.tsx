import { Snowfall } from "../ui/Snowfall";
import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { postApiAuthRegister } from "../../api/orval/auth/auth";
import type { RegisterUserRequest } from "../../api/orvalModelShim";
import { FaUserPlus } from "react-icons/fa";
import { PasswordInput } from "./PasswordInput";
import GdprFooterLinks from "../gdpr/GdprFooterLinks";
import { useCookieConsent } from "../../contexts/CookieConsentContext";
import { loginUrlWithReturn, readRedirectFromSearch } from "../../utils/auth/returnPath";
import "../../css/Login.css";
import axios from "axios";
import { axiosResponseDataMessage, errorMessage } from "../../utils/errorMessage";

interface RegisterPageProps {
  loginPath?: string;
  confirmEmailPath?: string;
}

const RegisterPage: React.FC<RegisterPageProps> = ({
  loginPath = "/login",
  confirmEmailPath = "/confirm-email",
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { strings } = useCookieConsent();
  const redirectPath = useMemo(() => readRedirectFromSearch(location.search, ""), [location.search]);
  const resolvedLoginPath = redirectPath
    ? loginUrlWithReturn(redirectPath)
    : loginPath;
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const canSubmit =
    login.trim().length > 0 &&
    email.trim().length > 0 &&
    password.trim().length > 0 &&
    confirmPassword.trim().length > 0 &&
    password === confirmPassword &&
    privacyAccepted &&
    !loading;

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!privacyAccepted) {
      setError(strings.registerPrivacyRequired);
      return;
    }

    setLoading(true);

    try {
      const req: RegisterUserRequest = {
        displayName: displayName.trim() || null,
        email: email.trim() || null,
        login: login.trim(),
        password,
        confirmPassword,
      };

      await postApiAuthRegister(req);

      const registeredEmail = email.trim();
      if (registeredEmail) {
        navigate(
          `${confirmEmailPath}?email=${encodeURIComponent(registeredEmail)}&registered=1`,
          { replace: true },
        );
        return;
      }

      navigate(resolvedLoginPath, { replace: true, state: { registered: true } });
    } catch (err: unknown) {
      let detailedMessage = "Registration failed.";

      if (axios.isAxiosError(err)) {
        if (err.response) {
          const status = err.response.status;
          const m = axiosResponseDataMessage(err.response.data);

          if (status >= 400 && status < 500) {
            detailedMessage = m ?? "Please check your input and try again.";
          } else {
            detailedMessage = m ?? "Server error. Please try again later.";
          }
        } else if (err.request) {
          detailedMessage =
            "Could not connect to the server. Please ensure it is running.";
        } else if (err.message) {
          detailedMessage = `Error: ${err.message}`;
        }

        if (err.config?.url && !err.response) {
          const fullUrl = err.config.baseURL
            ? `${err.config.baseURL}${err.config.url}`
            : err.config.url;
          detailedMessage += ` You can try opening <a href="${fullUrl}" target="_blank" rel="noopener noreferrer">${fullUrl}</a> in your browser.`;
        }
      } else {
        detailedMessage = `Error: ${errorMessage(err)}`;
      }

      setError(detailedMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
        <Snowfall className="snowfall-local" />
      <div className="login-wrapper">
        <div className="login-logo-circle">
          <img src="/favicon.png" alt="Logo" className="logo-icon-login" />
        </div>

        <h1 className="login-page-title">Create your account</h1>

        <div className="login">
          {error && (
            <p
              className="error-message"
              dangerouslySetInnerHTML={{ __html: error }}
            />
          )}

          <form onSubmit={handleRegister}>
            <div className="login-item">
              <h4>Display name (optional)</h4>
              <input
                type="text"
                name="displayName"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="input-login"
                placeholder=""
              />
            </div>

            <div className="login-item">
              <h4>Email</h4>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-login"
                required
                placeholder=""
              />
            </div>

            <div className="login-item">
              <h4>Login</h4>
              <input
                type="text"
                name="login"
                autoComplete="username"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className="input-login"
                required
                placeholder=""
              />
            </div>

            <div className="login-item">
              <h4>Password</h4>
              <PasswordInput
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-login"
                required
                placeholder=""
              />
            </div>

            <div className="login-item">
              <h4>Confirm password</h4>
              <PasswordInput
                name="confirmPassword"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-login"
                required
                placeholder=""
              />
            </div>

            <label className="register-privacy-row">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(event) => setPrivacyAccepted(event.target.checked)}
              />
              <span>
                {strings.registerPrivacyLabel}{" "}
                <Link to="/privacy">{strings.privacyPolicy}</Link>.
              </span>
            </label>

            <div className="login-item">
              <button
                className="btn primary btn-fullwidth"
                type="submit"
                disabled={!canSubmit}
              >
                <FaUserPlus className="icon" />{" "}
                {loading ? "Creating account..." : "Create account"}
              </button>
            </div>
          </form>
        </div>

        <div className="register-container">
          <p>
            Already have an account? <Link to={resolvedLoginPath}>Sign in</Link>
          </p>
          <GdprFooterLinks />
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
