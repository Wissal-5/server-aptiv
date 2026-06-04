package backend2.demo.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import backend2.demo.entity.DataEntity;

public interface DataRepository extends JpaRepository<DataEntity, Long> {
    List<DataEntity> findByHostnameContaining(String key);
    Optional<DataEntity> findByHostname(String hostname);

}
