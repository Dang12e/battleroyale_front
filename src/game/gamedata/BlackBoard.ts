import { GridData } from "./GridData";
import { HotbarData } from "./HotbarData";

export class BlackBoard{
    constructor(public gridMapData:GridData,
        public Hotbardata:HotbarData
    )
    {}
}