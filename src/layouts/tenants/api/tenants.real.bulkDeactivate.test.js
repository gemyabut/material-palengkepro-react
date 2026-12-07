// BUG-165 item 7: bulk deactivate posts to the backend's real route.
import apiClient from "../../../api/axios";
import { bulkDeactivateTenants } from "./tenants.real";

jest.mock("../../../api/axios", () => ({ __esModule: true, default: { post: jest.fn() } }));

describe("bulkDeactivateTenants", () => {
  it("posts { ids } to /tenants/bulk_deactivate/", async () => {
    apiClient.post.mockResolvedValue({ data: { deactivated: 2 } });
    const out = await bulkDeactivateTenants([1, 2]);
    expect(apiClient.post).toHaveBeenCalledTimes(1);
    expect(apiClient.post).toHaveBeenCalledWith("/tenants/bulk_deactivate/", { ids: [1, 2] });
    expect(out).toEqual({ deactivated: 2 });
  });
});
