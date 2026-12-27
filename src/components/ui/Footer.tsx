// src/components/ui/Footer.tsx
import React from "react";
import { useSessionDebugLine } from "../../hooks/useSessionDebugLine";
import { appVersion } from "../../version";
import { useTheme } from "../../contexts/useTheme";
import { newYearSeason } from "../../contexts/newYear";
import GdprFooterLinks from "../gdpr/GdprFooterLinks";
import "../../css/Footer.css";

const Footer: React.FC = () => {
    const sessionDebugLine = useSessionDebugLine();
    const { newYear } = useTheme();

    return (
        <footer className="footer">
            <p className="footer-line">
                {newYear ? (
                    <span className="footer-greeting">🎄 Happy New Year {newYearSeason(new Date())}! ❄️ </span>
                ) : null}
                © {new Date().getFullYear()} DataGate Monitor v.{appVersion}
            </p>
            {sessionDebugLine ? (
                <p
                    className="footer-session-debug"
                    title="JWT = access token. Idle = admin logout without API activity (any authenticated call resets it). Refresh = refresh token."
                >
                    Session: {sessionDebugLine}
                </p>
            ) : null}
            <GdprFooterLinks />
        </footer>
    );
};

export default Footer;
