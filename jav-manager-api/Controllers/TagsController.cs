using jav_manager_api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TagsController(AppDbContext _context) : ControllerBase
{

    [HttpGet]
    public async Task<ActionResult> GetAll()
    {
        var tags = await _context.Tags.OrderBy(t => t.Name).Select(t => t.Name).ToListAsync();
        return Ok(tags);
    }
}
