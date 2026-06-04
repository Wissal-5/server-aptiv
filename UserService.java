package backend2.demo.service;
import java.time.LocalDateTime;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import backend2.demo.entity.DataEntity;
import backend2.demo.entity.LogEntity;
import backend2.demo.entity.User;
import backend2.demo.repository.DataRepository;
import backend2.demo.repository.LogRepository;
import backend2.demo.repository.UserRepository;
import jakarta.transaction.Transactional;

@Service
public class UserService {

    @Autowired
    private UserRepository repo;
   @Autowired
private PasswordEncoder encoder;

public User login(String username, String password){
    return repo.findByUsername(username)
            .filter(u -> encoder.matches(password, u.getPassword()))
            .orElse(null);
}

    public User createUser(User user){
        return repo.save(user);
    }
    @Autowired
private DataRepository dataRepository;


@Autowired
private LogRepository logRepository;

    private void logAction(String username, String action, String hostname, String detail) {
    LogEntity log = new LogEntity();
    log.setUsername(username);
    log.setAction(action);
    log.setHostname(hostname);
    log.setDetail(detail);
    log.setDate(LocalDateTime.now());
    logRepository.save(log);
}

@Transactional
public void update(String hostname, DataEntity dto, String username) {
    DataEntity data = dataRepository.findByHostname(hostname)
        .orElseThrow(() -> new RuntimeException("Not found: " + hostname));

    
    StringBuilder detail = new StringBuilder();
    if (!eq(data.getUsername(), dto.getUsername()))
        detail.append("username: ").append(data.getUsername()).append(" → ").append(dto.getUsername()).append(" | ");
    if (!eq(data.getPassword(), dto.getPassword()))
        detail.append("password modifié | ");
    if (!eq(data.getIpAddress(), dto.getIpAddress()))
        detail.append("ip: ").append(data.getIpAddress()).append(" → ").append(dto.getIpAddress()).append(" | ");
    if (!eq(data.getOs(), dto.getOs()))
        detail.append("os: ").append(data.getOs()).append(" → ").append(dto.getOs()).append(" | ");
    if (!eq(data.getState(), dto.getState()))
        detail.append("station: ").append(data.getState()).append(" → ").append(dto.getState());

    data.setState(dto.getState());
    data.setHostname(dto.getHostname());
    data.setUsername(dto.getUsername());
    data.setPassword(dto.getPassword());
    data.setIpAddress(dto.getIpAddress());
    data.setOs(dto.getOs());
    dataRepository.save(data);

    logAction(username, "UPDATE", hostname, detail.toString().isEmpty() ? "Aucun changement" : detail.toString());
}

@Transactional
public void insert(DataEntity dto, String username) {
    dataRepository.save(dto);
    String detail = "user=" + dto.getUsername() + " | ip=" + dto.getIpAddress() + " | os=" + dto.getOs();
    logAction(username, "INSERT", dto.getHostname(), detail);
}

@Transactional
public void delete(String hostname, String username) {
    DataEntity data = dataRepository.findByHostname(hostname)
        .orElseThrow(() -> new RuntimeException("Not found: " + hostname));
    String detail = "user=" + data.getUsername() + " | ip=" + data.getIpAddress();
    dataRepository.delete(data);
    logAction(username, "DELETE", hostname, detail);
}

// Helper comparaison null-safe
private boolean eq(String a, String b) {
    return (a == null ? "" : a).equals(b == null ? "" : b);
}
}
