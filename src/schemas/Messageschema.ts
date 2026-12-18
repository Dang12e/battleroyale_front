

// Định nghĩa các kiểu message dùng chung cho toàn bộ các Room
import { z } from "zod";
import { InventoryEnum } from "../../Enums/InventoryEnum.js";
import { ActionEnum } from "../../Enums/ActionEnum.js";

export const GlobalMessages = {
  input:z.object(
    {
      move_x:z.number(),
      move_y:z.number(),
      selectedSlotId:z.number().int().min(0).max(InventoryEnum.maxValue),
      action:z.number().int().min(0).max(ActionEnum.run),
      target_x:z.number(),
      target_y:z.number()
    }
  ),
  index:z.object(
    {
      index:z.number().int().min(0).max(InventoryEnum.maxValue)
    }
  ),
  pickup:z.object({
    index:z.number().int().min(0).max(InventoryEnum.maxValue),
    id:z.string()
  }),
};

