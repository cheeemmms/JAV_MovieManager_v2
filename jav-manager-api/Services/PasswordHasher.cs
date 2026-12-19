using System.Security.Cryptography;
using System.Text;

namespace jav_manager_api.Services;

public static class PasswordHasher
{
    public static string Hash(string password, string salt) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(password + salt)));

    public static string CreateStored(string password)
    {
        var salt = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        return $"{salt}:{Hash(password, salt)}";
    }
}
