using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/diagnostics")]
public class DiagnosticsController(LibraryDiagnosticsService _diagnostics) : ControllerBase
{
    [HttpGet("check")]
    public async Task<ActionResult<DiagnosticsReport>> Check()
    {
        var report = await _diagnostics.CheckAsync();
        return Ok(report);
    }

    [HttpPost("repair")]
    public async Task<ActionResult<DiagnosticsRepairResult>> Repair([FromBody] DiagnosticsRepairRequest? request)
    {
        var result = await _diagnostics.RepairAsync(request ?? new DiagnosticsRepairRequest());
        return Ok(result);
    }

    [HttpPost("repair/{imdbId}")]
    public async Task<ActionResult<SingleMovieRepairResult>> RepairSingle(string imdbId)
    {
        var result = await _diagnostics.RepairSingleMovieAsync(imdbId);
        return Ok(result);
    }
}
