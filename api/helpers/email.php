<?php
/**
 * Email Helper — sends OTP emails via Gmail SMTP
 * Uses raw PHP sockets — no external library needed
 * Compatible with 123host shared hosting
 */

function sendOtpEmail($toEmail, $otpCode, $type = 'register') {
    $siteName = SMTP_FROM_NAME;
    $siteUrl  = SITE_URL;

    if ($type === 'register') {
        $subject = "=?UTF-8?B?" . base64_encode("[$siteName] Mã xác minh đăng ký") . "?=";
        $heading = 'Xác minh email của bạn';
        $message = 'Cảm ơn bạn đã đăng ký tài khoản tại KhoBau Digital. Vui lòng sử dụng mã OTP bên dưới để hoàn tất đăng ký:';
    } else {
        $subject = "=?UTF-8?B?" . base64_encode("[$siteName] Mã xác minh thay đổi email") . "?=";
        $heading = 'Xác minh email mới';
        $message = 'Bạn đã yêu cầu thay đổi email. Vui lòng sử dụng mã OTP bên dưới để xác nhận:';
    }

    $htmlBody = buildOtpHtml($heading, $message, $otpCode, $siteUrl);

    return smtpSend(SMTP_USER, $toEmail, $subject, $htmlBody);
}

function buildOtpHtml($heading, $message, $otpCode, $siteUrl) {
    return '<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#0a0a0a;">
  <div style="max-width:480px;margin:40px auto;background:#141414;border-radius:12px;border:1px solid #262626;overflow:hidden;">
    <div style="padding:32px 32px 24px;text-align:center;border-bottom:1px solid #262626;">
      <h1 style="margin:0;font-size:20px;color:#c9a96e;font-weight:600;letter-spacing:2px;">KHOBAU DIGITAL</h1>
    </div>
    <div style="padding:32px;">
      <h2 style="margin:0 0 16px;font-size:18px;color:#e8e8e8;">' . $heading . '</h2>
      <p style="margin:0 0 24px;font-size:14px;color:#999;line-height:1.6;">' . $message . '</p>
      <div style="background:#1a1a1a;border:2px dashed #c9a96e;border-radius:8px;padding:20px;text-align:center;margin:0 0 24px;">
        <span style="font-size:36px;font-weight:700;letter-spacing:8px;color:#c9a96e;">' . $otpCode . '</span>
      </div>
      <p style="margin:0 0 8px;font-size:12px;color:#666;">&#9201; Ma co hieu luc trong <strong style="color:#999;">10 phut</strong></p>
      <p style="margin:0;font-size:12px;color:#666;">Neu ban khong yeu cau ma nay, hay bo qua email nay.</p>
    </div>
    <div style="padding:16px 32px;background:#0d0d0d;text-align:center;border-top:1px solid #262626;">
      <p style="margin:0;font-size:11px;color:#555;">&copy; 2026 KhoBau Digital &mdash; <a href="' . $siteUrl . '" style="color:#c9a96e;text-decoration:none;">' . $siteUrl . '</a></p>
    </div>
  </div>
</body></html>';
}

function generateOtp() {
    return str_pad(random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
}

/**
 * Send email via SMTP using raw PHP sockets (SSL)
 * Works on shared hosting without PHPMailer
 */
function smtpSend($fromEmail, $toEmail, $subject, $htmlBody) {
    $host = SMTP_HOST;
    $port = SMTP_PORT;
    $user = SMTP_USER;
    $pass = SMTP_PASS;
    $fromName = SMTP_FROM_NAME;

    $errno = 0;
    $errstr = '';

    // Connect via SSL
    $conn = @stream_socket_client(
        "ssl://{$host}:{$port}",
        $errno, $errstr, 15,
        STREAM_CLIENT_CONNECT,
        stream_context_create(array('ssl' => array('verify_peer' => false, 'verify_peer_name' => false)))
    );

    if (!$conn) {
        error_log("SMTP connect failed: $errstr ($errno)");
        return false;
    }

    // Helper to send command and read response
    $resp = fgets($conn, 512);

    $sendCmd = function($cmd) use ($conn) {
        fwrite($conn, $cmd . "\r\n");
        return fgets($conn, 512);
    };

    $sendCmd("EHLO " . gethostname());
    // Read multi-line EHLO response
    while (true) {
        $line = fgets($conn, 512);
        if (!$line || $line[3] === ' ') break;
    }

    // AUTH LOGIN
    $sendCmd("AUTH LOGIN");
    $sendCmd(base64_encode($user));
    $authResp = $sendCmd(base64_encode($pass));

    if (strpos($authResp, '235') === false) {
        error_log("SMTP auth failed: $authResp");
        fclose($conn);
        return false;
    }

    // MAIL FROM
    $sendCmd("MAIL FROM:<{$fromEmail}>");
    // RCPT TO
    $sendCmd("RCPT TO:<{$toEmail}>");
    // DATA
    $sendCmd("DATA");

    // Build raw email
    $boundary = md5(time());
    $headers = "From: {$fromName} <{$fromEmail}>\r\n";
    $headers .= "To: {$toEmail}\r\n";
    $headers .= "Subject: {$subject}\r\n";
    $headers .= "MIME-Version: 1.0\r\n";
    $headers .= "Content-Type: text/html; charset=UTF-8\r\n";
    $headers .= "Content-Transfer-Encoding: base64\r\n";
    $headers .= "\r\n";
    $headers .= chunk_split(base64_encode($htmlBody));
    $headers .= "\r\n.\r\n";

    fwrite($conn, $headers);
    $dataResp = fgets($conn, 512);

    $sendCmd("QUIT");
    fclose($conn);

    $success = (strpos($dataResp, '250') !== false);
    if (!$success) {
        error_log("SMTP send failed: $dataResp");
    }
    return $success;
}
