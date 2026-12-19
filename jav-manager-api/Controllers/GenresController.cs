using jav_manager_api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class GenresController(AppDbContext _context) : ControllerBase
{

    [HttpGet]
    public async Task<ActionResult> GetAll()
    {
        var genres = await _context.Genres.OrderBy(g => g.Name).Select(g => g.Name).ToListAsync();
        return Ok(genres);
    }
}
