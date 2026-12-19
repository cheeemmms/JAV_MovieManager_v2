using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Serilog;

namespace jav_manager_api.Infrastructure;

public static class CertificateInitializer
{
    public static void EnsureExists(string path)
    {
        if (File.Exists(path)) return;

        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
            Directory.CreateDirectory(dir);

        using var rsa = RSA.Create(2048);
        var req = new CertificateRequest("CN=JAV Manager Local", rsa,
            HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        req.CertificateExtensions.Add(
            new X509BasicConstraintsExtension(false, false, 0, false));
        req.CertificateExtensions.Add(
            new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature, false));

        var cert = req.CreateSelfSigned(DateTimeOffset.Now, DateTimeOffset.Now.AddYears(10));
        File.WriteAllBytes(path, cert.Export(X509ContentType.Pfx));
        Log.Information("Self-signed certificate generated at {Path}", path);
    }
}
