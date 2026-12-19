using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DirectorsController(MovieQueryService _query) : ControllerBase
{

    [HttpGet]
    public async Task<ActionResult> GetAll()
    {
        var directors = await _query.GetAllDirectorsAsync();
        return Ok(directors);
    }
}

[ApiController]
[Route("api/[controller]")]
public class StudiosController(MovieQueryService _query) : ControllerBase
{

    [HttpGet]
    public async Task<ActionResult> GetAll()
    {
        var studios = await _query.GetAllStudiosAsync();
        return Ok(studios);
    }
}
