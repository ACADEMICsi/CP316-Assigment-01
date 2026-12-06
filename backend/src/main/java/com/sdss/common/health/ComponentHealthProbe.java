package com.sdss.common.health;

import java.util.List;

public interface ComponentHealthProbe {
    List<HealthDtos.ComponentStatus> probeAll();
}
